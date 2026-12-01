import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { recordAudit, type AuditRequest } from "../audit/public";
import {
  AccessDeniedError,
  SessionGuard,
  withRequestContext,
  type RequestContext,
  type RequestDb,
} from "../tenancy/public";
import {
  CourseValidationError,
  createCourse,
  createLaunchUrl,
  listCourses,
  packagePrefix,
  readSignedPackageFile,
  ScormValidationError,
  uploadCoursePackage,
} from "./courses";

@Controller("courses")
export class CoursesController {
  // T-051. FR-LMS-1 / FR-LMS-3.
  @Get()
  @UseGuards(SessionGuard)
  async list(@Req() request: AuditRequest) {
    const actor = requiredActor(request);
    return withActor(actor, async (db) => {
      const catalogue = await listCourses(db, actor);
      await writeAudit(db, actor, "read", "course", actor.tenantId);
      return catalogue;
    });
  }

  @Post()
  @UseGuards(SessionGuard)
  async create(@Req() request: AuditRequest, @Body() body: unknown) {
    const actor = requiredActor(request);
    if (!body || typeof body !== "object") throw new BadRequestException("Send a course body.");
    const record = body as Record<string, unknown>;
    try {
      return await withRequestContext(actor, async (db) => {
        const created = await createCourse(db, actor, {
          title: typeof record.title === "string" ? record.title : "",
          category: typeof record.category === "string" ? record.category : "",
          mandatoryForRoles: Array.isArray(record.mandatoryForRoles)
            ? record.mandatoryForRoles.filter((role): role is string => typeof role === "string")
            : [],
          refresherMonths:
            record.refresherMonths === null || record.refresherMonths === undefined
              ? null
              : Number(record.refresherMonths),
          provider: typeof record.provider === "string" ? record.provider : null,
          status: typeof record.status === "string" ? record.status : "active",
        });
        await writeAudit(db, actor, "write", "course", created.id);
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Post("packages/:packageId/launch-url")
  @UseGuards(SessionGuard)
  async launchUrl(
    @Req() request: AuditRequest,
    @Param("packageId") packageId: string,
    @Headers("x-forwarded-proto") proto: string | undefined,
    @Headers("host") host: string | undefined,
  ) {
    const actor = requiredActor(request);
    const base =
      process.env.API_PUBLIC_URL?.trim() ||
      (host ? `${proto === "https" ? "https" : "http"}://${host}` : process.env.API_URL) ||
      "http://localhost:4000";
    try {
      return await withRequestContext(actor, async (db) => {
        const launch = await createLaunchUrl(db, actor, packageId, base);
        await writeAudit(db, actor, "read", "course_package", packageId);
        return launch;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  @Get("packages/:packageId/files/*path")
  async deliverFile(
    @Param("packageId") packageId: string,
    @Param("path") filePath: string | string[],
    @Query("exp") exp: string | undefined,
    @Query("token") token: string | undefined,
    @Query("tenantId") tenantId: string | undefined,
    @Res() response: { setHeader: (name: string, value: string) => void; send: (body: Buffer) => void },
  ) {
    if (!exp || !token || !tenantId) throw new NotFoundException();
    const relativePath = Array.isArray(filePath) ? filePath.join("/") : filePath;
    const deliveryContext: RequestContext = {
      tenantId,
      userId: tenantId,
      role: "tenant_admin",
      homeIds: [],
      authorityId: null,
    };
    const file = await withRequestContext(deliveryContext, async (db) =>
      readSignedPackageFile({
        packageId,
        tenantId,
        relativePath,
        exp,
        token,
        loadPrefix: (id) => packagePrefix(db, id),
      }),
    );
    if (!file) throw new NotFoundException();
    response.setHeader("content-type", file.contentType);
    response.setHeader("cache-control", "private, max-age=60");
    response.send(file.bytes);
  }

  @Post(":courseId/packages")
  @UseGuards(SessionGuard)
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 80 * 1024 * 1024 },
    }),
  )
  async uploadPackage(
    @Req() request: AuditRequest,
    @Param("courseId") courseId: string,
    @UploadedFile() file: { buffer?: Buffer; originalname?: string } | undefined,
    @Body() body: unknown,
  ) {
    const actor = requiredActor(request);
    const zip = resolveZip(file, body);
    const fileName =
      file?.originalname ||
      (body && typeof body === "object" && typeof (body as Record<string, unknown>).fileName === "string"
        ? String((body as Record<string, unknown>).fileName)
        : undefined);
    try {
      return await withRequestContext(actor, async (db) => {
        const uploaded = await uploadCoursePackage(db, actor, courseId, {
          zip,
          ...(fileName ? { fileName } : {}),
        });
        await writeAudit(db, actor, "write", "course_package", uploaded.package.id);
        return uploaded;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
  }
}

function resolveZip(
  file: { buffer?: Buffer } | undefined,
  body: unknown,
): Uint8Array {
  if (file?.buffer && file.buffer.byteLength > 0) return new Uint8Array(file.buffer);
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.zipBase64 === "string" && record.zipBase64.trim()) {
      return new Uint8Array(Buffer.from(record.zipBase64, "base64"));
    }
  }
  throw new BadRequestException("Upload a SCORM zip file.");
}

function requiredActor(request: AuditRequest): RequestContext {
  const actor = request.auditContext;
  if (!actor) throw new ForbiddenException();
  return actor;
}

async function withActor<T>(actor: RequestContext, load: (db: RequestDb) => Promise<T>): Promise<T> {
  try {
    return await withRequestContext(actor, load);
  } catch (error) {
    if (error instanceof AccessDeniedError) throw new ForbiddenException();
    throw error;
  }
}

function mapWriteError(error: unknown): never {
  if (error instanceof CourseValidationError || error instanceof ScormValidationError) {
    throw new BadRequestException(error.message);
  }
  if (error instanceof AccessDeniedError) throw new NotFoundException();
  throw error;
}

async function writeAudit(
  db: RequestDb,
  actor: RequestContext,
  action: "read" | "write",
  objectType: string,
  objectId: string,
) {
  await recordAudit(db, actor, {
    actorType: "user",
    action,
    objectType,
    objectId,
    homeId: null,
    authorityId: null,
    clientId: null,
    ip: null,
    requestId: null,
  });
}
