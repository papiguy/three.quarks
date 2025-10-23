const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  entry: './src/index.ts',
  output: {
    filename: 'index.js',
    path: path.resolve(__dirname, 'dist'),
    library: 'ThreeQuarksWebGPU',
    libraryTarget: 'umd',
    globalObject: 'this'
  },
  resolve: {
    extensions: ['.ts', '.js']
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        use: 'ts-loader',
        exclude: /node_modules/
      }
    ]
  },
  externals: {
    'three/webgpu': {
      commonjs: 'three/webgpu',
      commonjs2: 'three/webgpu',
      amd: 'three/webgpu',
      root: 'THREE'
    },
    'three/tsl': {
      commonjs: 'three/tsl',
      commonjs2: 'three/tsl',
      amd: 'three/tsl',
      root: ['THREE', 'TSL']
    }
  },
  devServer: {
    static: {
      directory: path.join(__dirname, 'examples'),
    },
    compress: true,
    port: 8080,
    hot: true
  }
};
