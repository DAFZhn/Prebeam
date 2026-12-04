import { handle } from "../portal/handler.mjs";
export default function prebeam(req,res) {
  const route = new URL(req.url,"https://prebeam.invalid").searchParams.get("route");
  if(route && route.startsWith("/")) req.url=route;
  return handle(req,res);
}