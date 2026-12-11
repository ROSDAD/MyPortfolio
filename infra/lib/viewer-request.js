// CloudFront Function (cloudfront-js-2.0), viewer request.
// Placeholders in __CAPS__ are filled in by the stack at synth time.
import cf from "cloudfront";

const kvs = cf.kvs("__KVS_ID__");
const APEX = "__APEX__"; // empty when no custom domain is attached
const WWW = "__WWW__";

async function handler(event) {
  const req = event.request;
  const host = req.headers.host ? req.headers.host.value : "";

  // roshandadlani.com -> https://www.roshandadlani.com (same path)
  if (APEX && host === APEX) {
    return {
      statusCode: 301,
      statusDescription: "Moved Permanently",
      headers: { location: { value: "https://" + WWW + req.uri } },
    };
  }

  // Static export with trailingSlash: /about/ -> /about/index.html, /about -> /about/index.html
  let uri = req.uri;
  if (uri.endsWith("/")) {
    uri += "index.html";
  } else if (uri.split("/").pop().indexOf(".") === -1) {
    uri += "/index.html";
  }

  // Every deploy lives in releases/<commit>/. The "current" key picks one,
  // so a rollback is a single key change with no rebuild or cache flush.
  let release;
  try {
    release = await kvs.get("current");
  } catch (e) {
    release = "";
  }
  if (!release) {
    return { statusCode: 503, statusDescription: "Service Unavailable" };
  }

  req.uri = "/releases/" + release + uri;
  return req;
}
