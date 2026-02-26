const express = require('express');
const https = require('https');
const fs = require('fs');

const app = express();

// 读取SSL证书和密钥
const options = {
  key: fs.readFileSync('./ssl/server.key'),
  cert: fs.readFileSync('./ssl/server.cert')
};

// 设置静态文件目录
app.use(express.static('public'));

// 创建HTTPS服务器
const server = https.createServer(options, app);

// 启动服务器
const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on https://localhost:${PORT}`);
});
