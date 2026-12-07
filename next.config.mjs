/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['unpdf', 'mammoth', '@react-pdf/renderer'],
    // lib/export/diagramText.ts loads these at runtime (opentype.js loadSync) to
    // convert diagram label text to vector <path> outlines; without an explicit
    // include, Vercel's serverless file-tracing may not detect the loadSync(join(...))
    // call and would omit the .ttf files from the deployed function bundle.
    outputFileTracingIncludes: {
      '/api/teach/export': ['./lib/export/fonts/**/*'],
    },
  },
};

export default nextConfig;
