// The browser calls /api on this site and Next forwards it to the server,
// so the login cookie belongs to this site.
const server = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export default {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${server}/api/:path*` }];
  },
};
