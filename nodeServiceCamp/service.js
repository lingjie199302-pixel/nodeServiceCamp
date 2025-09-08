// 引入 Node.js 内置模块
const http = require('http');
const fs = require('fs');
const path = require('path');

/**
 * BookingDataManager 类
 * 充当booking的数据提供者，负责数据的获取、缓存和刷新
 */
class BookingDataManager {
  /**
   * 构造函数
   * @param {string} cacheFilePath - 缓存文件路径
   * @param {number} cacheExpiryTime - 缓存过期时间（毫秒）
   */
  constructor(cacheFilePath = './booking-cache.json', cacheExpiryTime = 3600000) {
    this.cacheFilePath = cacheFilePath;
    this.cacheExpiryTime = cacheExpiryTime; // 默认1小时
    this.bookingData = null;
    this.lastFetchTime = 0;
    this.isRefreshing = false;
    this.initializeCache();
  }

  /**
   * 初始化缓存
   * 读取本地缓存文件，如果存在且未过期则加载
   */
  initializeCache() {
    try {
      if (fs.existsSync(this.cacheFilePath)) {
        const cacheData = JSON.parse(fs.readFileSync(this.cacheFilePath, 'utf8'));
        const currentTime = Date.now();
        
        // 检查缓存是否过期
        if (cacheData.timestamp && (currentTime - cacheData.timestamp) < this.cacheExpiryTime) {
          this.bookingData = cacheData.data;
          this.lastFetchTime = cacheData.timestamp;
          console.log('从本地缓存加载booking数据');
          return;
        } else {
          console.log('缓存已过期，需要刷新数据');
        }
      }
      
      // 如果没有缓存或缓存已过期，则获取新数据
      this.refreshData();
    } catch (error) {
      console.error('初始化缓存失败:', error);
      // 初始化失败时，尝试获取新数据
      this.refreshData();
    }
  }

  /**
   * 从服务获取booking数据
   * @returns {Promise<Object>} booking数据
   */
  async fetchDataFromService() {
    try {
      // 这里模拟从远程服务获取数据
      // 实际应用中，这里应该是一个API调用
      console.log('从服务获取booking数据...');
      
      // 模拟API延迟
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // 使用示例数据
      const bookingData = {
        "shipReference": "ABCDEF",
        "shipToken": "AAAABBBCCCCDDD",
        "canIssueTicketChecking": false,
        "expiryTime": "1722409261",
        "duration": 2430,
        "segments": [
          {
            "id": 1,
            "originAndDestinationPair": {
              "destination": {
                "code": "BBB",
                "displayName": "BBB DisplayName",
                "url": "www.ship.com"
              },
              "destinationCity": "AAA",
              "origin": {
                "code": "AAA",
                "displayName": "AAA DisplayName",
                "url": "www.ship.com"
              },
              "originCity": "BBB"
            }
          },
          {
            "id": 2,
            "originAndDestinationPair": {
              "destination": {
                "code": "CCC",
                "displayName": "CCC DisplayName",
                "url": "www.ship.com"
              },
              "destinationCity": "CCC",
              "origin": {
                "code": "BBB",
                "displayName": "BBB DisplayName",
                "url": "www.ship.com"
              },
              "originCity": "BBB"
            }
          }
        ]
      };
      
      return bookingData;
    } catch (error) {
      throw new Error(`获取booking数据失败: ${error.message}`);
    }
  }

  /**
   * 保存数据到本地缓存
   * @param {Object} data - 要缓存的数据
   */
  saveToCache(data) {
    try {
      const cacheData = {
        timestamp: Date.now(),
        data: data
      };
      
      fs.writeFileSync(this.cacheFilePath, JSON.stringify(cacheData, null, 2));
      console.log('数据已保存到本地缓存');
    } catch (error) {
      console.error('保存缓存失败:', error);
    }
  }

  /**
   * 刷新数据
   * 从服务获取最新数据并更新缓存
   * @returns {Promise<Object>} 最新的booking数据
   */
  async refreshData() {
    // 防止并发刷新
    if (this.isRefreshing) {
      console.log('数据正在刷新中，请稍后再试');
      return this.bookingData;
    }
    
    try {
      this.isRefreshing = true;
      console.log('开始刷新booking数据...');
      
      // 获取新数据
      const newData = await this.fetchDataFromService();
      
      // 检查数据有效性
      if (!newData || !newData.shipReference) {
        throw new Error('获取到的数据格式无效');
      }
      
      // 处理数据时效性
      this.processDataExpiry(newData);
      
      // 合并新旧数据（如果需要）
      const mergedData = this.mergeData(this.bookingData, newData);
      
      // 更新内存中的数据和获取时间
      this.bookingData = mergedData;
      this.lastFetchTime = Date.now();
      
      // 保存到本地缓存
      this.saveToCache(mergedData);
      
      console.log('booking数据刷新成功');
      return mergedData;
    } catch (error) {
      console.error('刷新数据失败:', error);
      // 如果刷新失败但有缓存数据，则返回缓存数据
      return this.bookingData;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * 处理数据时效性
   * 检查并处理数据的过期时间
   * @param {Object} data - booking数据
   */
  processDataExpiry(data) {
    if (data && data.expiryTime) {
      // 将字符串时间戳转换为数字
      const expiryTimestamp = parseInt(data.expiryTime, 10) * 1000; // 转换为毫秒
      const currentTime = Date.now();
      
      // 添加是否过期的标志
      data.isExpired = currentTime > expiryTimestamp;
      
      // 计算剩余有效时间（毫秒）
      data.remainingTime = Math.max(0, expiryTimestamp - currentTime);
      
      console.log(`数据${data.isExpired ? '已过期' : '有效'}，剩余时间: ${Math.floor(data.remainingTime / 1000)}秒`);
    }
  }

  /**
   * 合并新旧数据
   * 在保留旧数据某些字段的同时更新其他字段
   * @param {Object} oldData - 旧数据
   * @param {Object} newData - 新数据
   * @returns {Object} 合并后的数据
   */
  mergeData(oldData, newData) {
    // 如果没有旧数据，直接返回新数据
    if (!oldData) return newData;
    
    // 这里可以实现自定义的合并逻辑
    // 例如，保留旧数据中的某些用户设置或本地状态
    // 同时更新服务器返回的新信息
    
    // 简单示例：保留旧数据中的自定义字段（如果有）
    if (oldData.customFields) {
      newData.customFields = oldData.customFields;
    }
    
    return newData;
  }

  /**
   * 获取booking数据
   * 如果数据已过期或接近过期，会自动刷新
   * @param {boolean} forceRefresh - 是否强制刷新数据
   * @returns {Promise<Object>} booking数据
   */
  async getBookingData(forceRefresh = false) {
    try {
      const currentTime = Date.now();
      const dataAge = currentTime - this.lastFetchTime;
      
      // 判断是否需要刷新数据
      const needsRefresh = forceRefresh || 
                          !this.bookingData || 
                          dataAge > this.cacheExpiryTime || 
                          (this.bookingData.isExpired);
      
      if (needsRefresh) {
        console.log('数据需要刷新');
        return await this.refreshData();
      }
      
      // 如果数据接近过期（例如剩余时间不足总时效的20%），后台刷新
      if (this.bookingData && 
          this.bookingData.remainingTime && 
          this.bookingData.remainingTime < (this.cacheExpiryTime * 0.2)) {
        console.log('数据接近过期，后台刷新');
        this.refreshData().catch(err => console.error('后台刷新失败:', err));
      }
      
      return this.bookingData;
    } catch (error) {
      console.error('获取booking数据失败:', error);
      throw error;
    }
  }
}

// 创建BookingDataManager实例
const bookingManager = new BookingDataManager();

// 创建HTTP服务器
const server = http.createServer(async (req, res) => {
  // 设置CORS头，允许跨域请求
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  // 处理OPTIONS请求（预检请求）
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  
  // 解析URL路径
  const urlPath = req.url.split('?')[0];
  
  try {
    // 处理静态文件请求
    if (urlPath === '/' || urlPath === '/index.html') {
      // 提供首页
      const filePath = path.join(__dirname, 'public', 'index.html');
      fs.readFile(filePath, (err, content) => {
        if (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('500 内部服务器错误');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
      });
      return;
    } 
    else if (urlPath === '/app.js') {
      // 提供JavaScript文件
      const filePath = path.join(__dirname, 'public', 'app.js');
      fs.readFile(filePath, (err, content) => {
        if (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('500 内部服务器错误');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        res.end(content);
      });
      return;
    }
    // API路由处理
    else if (urlPath === '/api/booking') {
      // 获取booking数据
      const forceRefresh = req.url.includes('refresh=true');
      const bookingData = await bookingManager.getBookingData(forceRefresh);
      
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(bookingData));
    } 
    else if (urlPath === '/api/booking/refresh') {
      // 强制刷新booking数据
      const refreshedData = await bookingManager.refreshData();
      
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(refreshedData));
    }
    else {
      // 404 - 未找到
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
    }
  } catch (error) {
    // 处理错误
    console.error('请求处理错误:', error);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: '服务器内部错误', message: error.message }));
  }
});

// 配置端口
const port = 3000;
const host = 'localhost';

// 启动服务器
server.listen(port, host, () => {
  console.log(`Booking Data Manager 服务已启动: http://${host}:${port}/`);
});
