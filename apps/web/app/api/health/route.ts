import { healthResponse } from "@inkfish/shared";

export function GET(): Response {
  return Response.json(healthResponse("web"));
}
