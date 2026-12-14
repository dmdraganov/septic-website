import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    localPatterns: [{ pathname: '/images/**' }],
  },
  output: 'standalone',
  serverExternalPackages: ['@huggingface/transformers', 'onnxruntime-node'],
  outputFileTracingIncludes: {
    '/api/chat': [
      './node_modules/onnxruntime-node/package.json',
      './node_modules/onnxruntime-node/dist/*.js',
      './node_modules/onnxruntime-common/package.json',
      './node_modules/onnxruntime-common/dist/cjs/**/*',
      `./node_modules/onnxruntime-node/bin/napi-v6/${process.platform}/${process.arch}/**/*`,
    ],
  },
};

export default nextConfig;
