const path = require('path')

module.exports = {
  entry: {
    'ai-team-chat-launcher': path.join(__dirname, 'js', 'ai-team-chat-launcher.js'),
    'smart-talk-integrated': path.join(__dirname, 'js', 'smart-talk-integrated.js'),
    'global-smart-talk-v2': path.join(__dirname, 'js', 'global-smart-talk-v2.js'),
    // dashboard widget removed
  },
  output: {
    path: path.resolve(__dirname, 'js'),
    publicPath: '/custom_apps/dashboardtalk/js/',
    filename: '[name].js'
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        loader: 'babel-loader',
        exclude: /node_modules/
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      },
      {
        test: /\.(png|jpe?g|gif|svg)$/,
        loader: 'file-loader',
        options: {
          name: '[name].[ext]?[hash]'
        }
      }
    ]
  },
  resolve: {
    extensions: ['.js'],
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  },
  devtool: 'source-map'
}
