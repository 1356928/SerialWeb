// 全局变量
let isPortOpen = false;
let port = null;
let reader = null;
let writer = null;
let availablePorts = [];

// 初始化
function init() {
  // 绑定按钮事件
  document.getElementById('refreshPorts').addEventListener('click', refreshPorts);
  document.getElementById('openPort').addEventListener('click', togglePort);
  document.getElementById('sendBtn').addEventListener('click', sendData);
  document.getElementById('clearSend').addEventListener('click', () => {
    document.getElementById('sendData').value = '';
  });
  document.getElementById('clearReceive').addEventListener('click', () => {
    document.getElementById('receiveData').innerHTML = '';
  });

  // 绑定波特率选择事件
  document.getElementById('baudRate').addEventListener('change', (e) => {
    const customBaudRateInput = document.getElementById('customBaudRate');
    if (e.target.value === 'custom') {
      customBaudRateInput.disabled = false;
      customBaudRateInput.focus();
    } else {
      customBaudRateInput.disabled = true;
    }
  });

  // 初始化时检查串口支持
  refreshPorts();
}

// 刷新串口列表
async function refreshPorts() {
  const portSelect = document.getElementById('portSelect');
  portSelect.innerHTML = '<option value="">请选择串口</option>';
  
  // 检查Web Serial API支持
  console.log('=== Checking Web Serial API support ===');
  console.log('navigator object exists:', !!navigator);
  console.log('navigator.serial:', navigator.serial);
  console.log('typeof navigator.serial:', typeof navigator.serial);
  console.log('"serial" in navigator:', 'serial' in navigator);
  console.log('Location:', window.location.href);
  console.log('Protocol:', window.location.protocol);
  console.log('Hostname:', window.location.hostname);
  console.log('Browser user agent:', navigator.userAgent);
  
  // 检查协议
  const isSecure = window.location.protocol === 'https:';
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  console.log('Is secure:', isSecure);
  console.log('Is localhost:', isLocalhost);
  console.log('Is allowed origin:', isSecure || isLocalhost);
  
  if (!isSecure && !isLocalhost) {
    const message = 'Web Serial API 仅在 HTTPS 或 localhost 环境下可用。请通过 https 或 localhost 访问。';
    updateStatus(message);
    console.error('Web Serial API requires HTTPS or localhost');
    return;
  }
  
  // 使用Web Serial API
  if ('serial' in navigator) {
    console.log('Web Serial API is supported!');
    try {
      // 获取已授权的串口列表
      console.log('Calling navigator.serial.getPorts()...');
      availablePorts = await navigator.serial.getPorts();
      console.log('Available ports:', availablePorts);
      console.log('Number of available ports:', availablePorts.length);
      
      if (availablePorts.length > 0) {
        availablePorts.forEach((p, index) => {
          const option = document.createElement('option');
          option.value = index;
          // 尝试获取串口信息
          let portInfo = `串口 ${index + 1}`;
          // 检查串口对象是否有更多信息
          if (p.name) {
            portInfo += ` (${p.name})`;
          } else if (p.path) {
            portInfo += ` (${p.path})`;
          }
          option.textContent = portInfo;
          portSelect.appendChild(option);
        });
        updateStatus(`已刷新串口列表，发现 ${availablePorts.length} 个已授权串口。注意：Web Serial API 只能显示已授权的串口，新串口需要通过"打开串口"按钮授权。`);
      } else {
        updateStatus('未发现已授权的串口，请点击打开串口选择并授权新设备。');
      }
    } catch (error) {
      console.error('Error refreshing ports:', error);
      updateStatus(`刷新串口列表失败: ${error.message}`);
    }
  } else {
    console.error('Web Serial API is NOT supported in this browser');
    // 检查是否是浏览器版本问题
    const userAgent = navigator.userAgent;
    let browserName = '未知浏览器';
    
    if (userAgent.includes('Chrome')) {
      browserName = 'Chrome';
    } else if (userAgent.includes('Edge')) {
      browserName = 'Edge';
    } else if (userAgent.includes('Vivaldi')) {
      browserName = 'Vivaldi';
    } else if (userAgent.includes('Firefox')) {
      browserName = 'Firefox';
    } else if (userAgent.includes('Safari')) {
      browserName = 'Safari';
    }
    
    updateStatus(`Web Serial API 不可用，${browserName} 浏览器版本可能过旧，请更新到最新版本。`);
  }
}

// 打开/关闭串口
async function togglePort() {
  if (isPortOpen) {
    // 关闭串口
    try {
      // 首先设置isPortOpen为false，防止重复操作
      isPortOpen = false;
      
      // 按照正确的顺序关闭资源
      if (reader) {
        try {
          await reader.cancel();
        } catch (error) {
          console.warn('Error cancelling reader:', error);
        }
        reader = null;
      }
      
      if (writer) {
        try {
          await writer.close();
        } catch (error) {
          console.warn('Error closing writer:', error);
        }
        writer = null;
      }
      
      if (port) {
        try {
          await port.close();
        } catch (error) {
          console.warn('Error closing port:', error);
        }
        port = null;
      }
      
      // 更新UI状态
      document.getElementById('openPort').textContent = '打开串口';
      document.getElementById('openPort').classList.remove('bg-danger');
      document.getElementById('openPort').classList.add('bg-primary');
      updateStatus('串口已关闭');
    } catch (error) {
      console.error('Error closing port:', error);
      updateStatus(`关闭串口失败: ${error.message}`);
      // 确保状态正确
      isPortOpen = false;
      reader = null;
      writer = null;
      port = null;
      document.getElementById('openPort').textContent = '打开串口';
      document.getElementById('openPort').classList.remove('bg-danger');
      document.getElementById('openPort').classList.add('bg-primary');
    }
  } else {
    // 打开串口
    try {
      // 检查Web Serial API是否可用
      if (!('serial' in navigator)) {
        updateStatus('Web Serial API 不可用，请更新浏览器到最新版本');
        throw new Error('Web Serial API is not supported');
      }
      
      // 获取用户选择的串口
      const portIndex = parseInt(document.getElementById('portSelect').value);
      
      if (!isNaN(portIndex) && portIndex >= 0 && portIndex < availablePorts.length) {
        // 使用已授权的串口
        port = availablePorts[portIndex];
      } else {
        // 请求用户选择新的串口
        port = await navigator.serial.requestPort();
        // 更新可用串口列表
        await refreshPorts();
      }
      
      // 获取串口配置
      let baudRate;
      const baudRateSelect = document.getElementById('baudRate');
      if (baudRateSelect.value === 'custom') {
        const customBaudRate = parseInt(document.getElementById('customBaudRate').value);
        if (isNaN(customBaudRate) || customBaudRate <= 0) {
          updateStatus('请输入有效的自定义波特率');
          throw new Error('Invalid custom baud rate');
        }
        baudRate = customBaudRate;
      } else {
        baudRate = parseInt(baudRateSelect.value);
      }
      const dataBits = parseInt(document.getElementById('dataBits').value);
      const stopBits = parseInt(document.getElementById('stopBits').value);
      const parity = document.getElementById('parity').value;
      
      // 打开串口
      await port.open({ 
        baudRate,
        dataBits,
        stopBits,
        parity
      });
      
      // 获取读写器
      const textDecoder = new TextDecoderStream();
      const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
      reader = textDecoder.readable.getReader();
      
      const textEncoder = new TextEncoderStream();
      const writableStreamClosed = textEncoder.readable.pipeTo(port.writable);
      writer = textEncoder.writable.getWriter();
      
      // 监听数据
      (async () => {
        try {
          let buffer = '';
          const newlineRegex = /\r?\n/g;
          
          while (true) {
            const { value, done } = await reader.read();
            if (done) {
              // 如果还有剩余数据，处理完
              if (buffer) {
                addReceivedData(buffer);
                buffer = '';
              }
              break;
            }
            if (value) {
              console.log('Received raw data:', JSON.stringify(value));
              
              // 将新数据添加到缓冲区
              buffer += value;
              
              // 检查是否有完整的行
              let hasNewline = buffer.includes('\n') || buffer.includes('\r');
              
              if (hasNewline) {
                // 按换行符分割数据
                let match;
                while ((match = newlineRegex.exec(buffer)) !== null) {
                  const line = buffer.substring(0, match.index + match[0].length);
                  console.log('Processing line:', JSON.stringify(line));
                  addReceivedData(line);
                  buffer = buffer.substring(match.index + match[0].length);
                }
              } else {
                // 没有换行符，直接处理数据
                console.log('Processing without newline:', JSON.stringify(buffer));
                addReceivedData(buffer);
                buffer = '';
              }
            }
          }
        } catch (error) {
          console.error('Error reading from port:', error);
          updateStatus(`读取数据失败: ${error.message}`);
        }
      })();
      
      isPortOpen = true;
      document.getElementById('openPort').textContent = '关闭串口';
      document.getElementById('openPort').classList.remove('bg-primary');
      document.getElementById('openPort').classList.add('bg-danger');
      updateStatus('串口已打开');
    } catch (error) {
      console.error('Error opening port:', error);
      updateStatus(`打开串口失败: ${error.message}`);
    }
  }
}

// 发送数据
async function sendData() {
  let data = document.getElementById('sendData').value;
  if (!data) {
    updateStatus('请输入要发送的数据');
    return;
  }

  if (!isPortOpen) {
    updateStatus('请先打开串口');
    return;
  }

  try {
    if (!port || !writer) {
      updateStatus('串口未正确初始化');
      return;
    }

    // 检查是否以16进制发送
    const hexSend = document.getElementById('hexSend').checked;
    if (hexSend) {
      // 验证16进制字符串
      if (!isValidHex(data)) {
        updateStatus('16进制发送格式错误，请输入有效的16进制字符');
        return;
      }
      // 将16进制转换为普通字符串
      data = hexToString(data);
    }

    await writer.write(data);
    updateStatus('数据发送成功');
  } catch (error) {
    console.error('Error sending data:', error);
    updateStatus(`发送数据失败: ${error.message}`);
  }
}

// 辅助函数：将字符串转换为16进制
function stringToHex(str) {
  return Array.from(str)
    .map(char => char.charCodeAt(0).toString(16).padStart(2, '0'))
    .join(' ');
}

// 辅助函数：将16进制字符串转换为普通字符串
function hexToString(hexStr) {
  const hexArray = hexStr.replace(/\s+/g, '').match(/.{1,2}/g) || [];
  return hexArray
    .map(hex => String.fromCharCode(parseInt(hex, 16)))
    .join('');
}

// 辅助函数：验证16进制字符串
function isValidHex(hexStr) {
  return /^[0-9a-fA-F\s]*$/.test(hexStr);
}

// 添加接收数据
function addReceivedData(data) {
  const receiveData = document.getElementById('receiveData');
  const now = new Date();
  const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}.${now.getMilliseconds().toString().padStart(3, '0')}`;
  
  // 检查是否显示时间戳
  const showTimestamp = document.getElementById('showTimestamp').checked;
  
  // 检查是否以16进制显示
  const hexDisplay = document.getElementById('hexDisplay').checked;
  const displayData = hexDisplay ? stringToHex(data) : data;
  
  const dataElement = document.createElement('div');
  if (showTimestamp) {
    dataElement.innerHTML = `<span class="text-gray-500">[${timeStr}]</span> ${displayData}`;
  } else {
    dataElement.textContent = displayData;
  }
  receiveData.appendChild(dataElement);

  // 自动滚动
  if (document.getElementById('autoScroll').checked) {
    receiveData.scrollTop = receiveData.scrollHeight;
  }
}

// 更新状态
function updateStatus(message) {
  const status = document.getElementById('status');
  status.textContent = `状态: ${message}`;
  
  // 5秒后清空状态
  setTimeout(() => {
    status.textContent = '状态: 就绪';
  }, 5000);
}

// 页面加载完成后初始化
window.addEventListener('load', init);
