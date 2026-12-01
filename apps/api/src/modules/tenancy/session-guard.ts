import { CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { openSession } from "@inkfish/shared";
import type { RequestContext } from "./request-context";
import type { AuditRequest } from "../audit/public";

export type DirectoryRequest = AuditRequest & {
  headers?: { authorization?: string | string[] };
};

@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<DirectoryRequest>();
    const session = openSession(bearer(request.headers?.authorization));
    if (!session) return false;
    const actor: RequestContext = {
      tenantId: session.tenantId,
      userId: session.userId,
      role: session.role,
      homeIds: session.homeIds,
      authorityId: session.authorityId,
    };
    request.auditContext = actor;
    request.params = { ...(request.params ?? {}), tenantId: session.tenantId, userId: session.userId };
    request.actorType = "user";
    return true;
  }
}

function bearer(value: string | string[] | undefined): string | undefined {
  const header = Array.isArray(value) ? value[0] : value;
  if (!header?.startsWith("Bearer ")) return undefined;
  return header.slice("Bearer ".length);
}
