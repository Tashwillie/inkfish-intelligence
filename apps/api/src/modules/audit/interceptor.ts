// FR-AUD-1. Handlers opt in with @Audited. The event stores the object id, never the response.

import { Injectable, SetMetadata, type CallHandler, type ExecutionContext, type NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { concatMap, type Observable } from "rxjs";
import { withRequestContext, type RequestContext } from "../tenancy/public";
import {
  AuditEventInvalidError,
  prepareAuditEvent,
  recordAudit,
  type ActorType,
  type AuditAction,
  type NewAuditEvent,
  actorTypes,
} from "./record";

export const AUDIT_METADATA = "inkfish:audit";

export type AuditMark = {
  action: AuditAction;
  objectType: string;
  idParam: string;
  homeParam?: string;
  authorityParam?: string;
};

export type AuditRequest = {
  auditContext?: RequestContext;
  params?: Readonly<Record<string, string | undefined>>;
  ip?: string;
  requestId?: string;
  clientId?: string;
  actorType?: string;
};

export class AuditActorMissingError extends Error {
  constructor() {
    super("Audit actor is missing.");
    this.name = "AuditActorMissingError";
  }
}

export function Audited(mark: AuditMark): MethodDecorator {
  return SetMetadata(AUDIT_METADATA, mark);
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const mark = this.reflector.get<AuditMark | undefined>(AUDIT_METADATA, context.getHandler());
    if (!mark) return next.handle();

    const request = context.switchToHttp().getRequest<AuditRequest>();
    const auditContext = request.auditContext;
    if (!auditContext) throw new AuditActorMissingError();

    const event = prepareAuditEvent(auditContext, this.eventFor(mark, request));
    return next.handle().pipe(
      concatMap(async (body: unknown) => {
        await withRequestContext(auditContext, (db) => recordAudit(db, auditContext, event));
        return body;
      }),
    );
  }

  private eventFor(mark: AuditMark, request: AuditRequest): NewAuditEvent {
    const actorType = actorTypes.find((value) => value === request.actorType) ?? "user";
    return {
      actorType: actorType as ActorType,
      action: mark.action,
      objectType: mark.objectType,
      objectId: requiredParam(request, mark.idParam),
      homeId: optionalParam(request, mark.homeParam),
      authorityId: optionalParam(request, mark.authorityParam),
      clientId: request.clientId ?? null,
      ip: request.ip ?? null,
      requestId: request.requestId ?? null,
    };
  }
}

function requiredParam(request: AuditRequest, name: string): string {
  const value = request.params?.[name];
  if (!value) throw new AuditEventInvalidError();
  return value;
}

function optionalParam(request: AuditRequest, name: string | undefined): string | null {
  if (!name) return null;
  const value = request.params?.[name];
  if (!value) throw new AuditEventInvalidError();
  return value;
}
