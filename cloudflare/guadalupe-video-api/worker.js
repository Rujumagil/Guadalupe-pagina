// Retired upload service. No provider credentials or uploads are accepted.
export default { async fetch() { return new Response(JSON.stringify({error:"video_service_retired"}), {status:410,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}}); } };
