import http from 'node:http';

const TARGET_HOST = 'https://catclass.net/';
const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
  try {
    // 1. Build target URL
    const targetUrl = new URL(req.url, TARGET_HOST);

    // 2. Prepare request headers
    const headers = new Headers(req.headers);
    headers.delete('cf-connecting-ip');
    headers.delete('x-forwarded-for');
    headers.set('referer', TARGET_HOST);
    headers.set('origin', TARGET_HOST);

    // 3. Configure fetch options
    const init = {
      method: req.method,
      headers: headers,
      redirect: 'follow',
      // Pass the request stream directly for POST/PUT bodies
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
      duplex: 'half' // Required in Node.js for streaming request bodies
    };

    // 4. Fetch from target
    const targetResponse = await fetch(targetUrl, init);

    // 5. Prepare response headers
    const responseHeaders = new Headers(targetResponse.headers);
    responseHeaders.set('Access-Control-Allow-Origin', '*');
    responseHeaders.set('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
    responseHeaders.delete('x-frame-options');
    responseHeaders.delete('content-security-policy');
    responseHeaders.set('x-frame-options', 'ALLOW');
    responseHeaders.set('cache-control', 'no-store, no-cache');

    // 6. Write status and headers to client
    res.writeHead(
      targetResponse.status, 
      targetResponse.statusText, 
      Object.fromEntries(responseHeaders.entries())
    );

    // 7. Stream the response body
    if (targetResponse.body) {
      const reader = targetResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
    res.end();

  } catch (error) {
    console.error('Proxy error:', error);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, () => {
  console.log(`Proxy server running on port ${PORT}`);
});
