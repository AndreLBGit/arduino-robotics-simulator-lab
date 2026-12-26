// The visit counter of the public website. A shared link has the full project after "#", so only the path goes out.
export function cleanVisit(event) {
  const url = new URL(event.url);
  // The name of a private project is not necessary for a count.
  const path = url.pathname.replace(/^\/project\/.+$/, '/project');
  return { ...event, url: url.origin + path };
}
