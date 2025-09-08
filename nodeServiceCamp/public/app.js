/**
 * Booking数据管理器
 * 负责获取、处理和展示booking数据
 */
class BookingDataManager {
  /**
   * 构造函数
   * @param {string} apiUrl - API接口URL
   */
  constructor(apiUrl) {
    this.apiUrl = apiUrl;
    this.bookingData = null;
    this.isLoading = false;
    
    // 绑定DOM元素
    this.loadingElement = document.getElementById('loading');
    this.bookingContainer = document.getElementById('booking-container');
    this.refreshButton = document.getElementById('refresh-button');
    
    // 绑定事件处理函数
    this.refreshButton.addEventListener('click', () => this.fetchData(true));
    
    // 页面可见性变化监听
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        console.log('页面变为可见，获取最新数据');
        this.fetchData();
      }
    });
    
    // 初始加载数据
    this.fetchData();
  }
  
  /**
   * 从API获取booking数据
   * @param {boolean} forceRefresh - 是否强制刷新
   */
  async fetchData(forceRefresh = false) {
    try {
      this.isLoading = true;
      this.updateLoadingState();
      
      // 构建URL，添加刷新参数
      const url = forceRefresh ? `${this.apiUrl}?refresh=true` : this.apiUrl;
      
      console.log(`正在获取booking数据: ${url}`);
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`API请求失败: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('获取到的booking数据:', data);
      
      this.bookingData = data;
      this.renderBookingData();
    } catch (error) {
      console.error('获取数据失败:', error);
      this.showError(error.message);
    } finally {
      this.isLoading = false;
      this.updateLoadingState();
    }
  }
  
  /**
   * 更新加载状态显示
   */
  updateLoadingState() {
    if (this.isLoading) {
      this.loadingElement.style.display = 'block';
      this.bookingContainer.style.display = 'none';
    } else {
      this.loadingElement.style.display = 'none';
      this.bookingContainer.style.display = 'block';
    }
  }
  
  /**
   * 显示错误信息
   * @param {string} message - 错误信息
   */
  showError(message) {
    this.loadingElement.textContent = `加载失败: ${message}`;
    this.loadingElement.style.color = 'red';
    this.loadingElement.style.display = 'block';
  }
  
  /**
   * 渲染booking数据到页面
   */
  renderBookingData() {
    if (!this.bookingData) return;
    
    // 更新基本信息
    document.getElementById('ship-reference').textContent = this.bookingData.shipReference;
    document.getElementById('ship-token').textContent = this.bookingData.shipToken;
    document.getElementById('can-issue-ticket').textContent = 
      this.bookingData.canIssueTicketChecking ? '是' : '否';
    document.getElementById('duration').textContent = this.bookingData.duration;
    
    // 处理过期状态
    const expiryStatusElement = document.getElementById('expiry-status');
    if (this.bookingData.isExpired) {
      expiryStatusElement.textContent = '数据已过期';
      expiryStatusElement.className = 'status expired';
    } else {
      const remainingMinutes = Math.floor(this.bookingData.remainingTime / (60 * 1000));
      expiryStatusElement.textContent = `数据有效，剩余 ${remainingMinutes} 分钟`;
      expiryStatusElement.className = 'status valid';
    }
    
    // 渲染行程段
    this.renderSegments();
  }
  
  /**
   * 渲染行程段数据
   */
  renderSegments() {
    const segmentsContainer = document.getElementById('segments-list');
    segmentsContainer.innerHTML = '';
    
    if (!this.bookingData.segments || this.bookingData.segments.length === 0) {
      segmentsContainer.innerHTML = '<p>没有行程段数据</p>';
      return;
    }
    
    this.bookingData.segments.forEach(segment => {
      const segmentElement = document.createElement('div');
      segmentElement.className = 'segment';
      
      const pair = segment.originAndDestinationPair;
      
      segmentElement.innerHTML = `
        <h3>行程段 #${segment.id}</h3>
        <div class="segment-details">
          <div class="location-box">
            <h4>出发地</h4>
            <p><strong>代码:</strong> ${pair.origin.code}</p>
            <p><strong>名称:</strong> ${pair.origin.displayName}</p>
            <p><strong>城市:</strong> ${pair.originCity}</p>
            <p><strong>URL:</strong> <a href="${pair.origin.url}" target="_blank">${pair.origin.url}</a></p>
          </div>
          <div class="location-box">
            <h4>目的地</h4>
            <p><strong>代码:</strong> ${pair.destination.code}</p>
            <p><strong>名称:</strong> ${pair.destination.displayName}</p>
            <p><strong>城市:</strong> ${pair.destinationCity}</p>
            <p><strong>URL:</strong> <a href="${pair.destination.url}" target="_blank">${pair.destination.url}</a></p>
          </div>
        </div>
      `;
      
      segmentsContainer.appendChild(segmentElement);
    });
  }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  // 创建BookingDataManager实例
  const bookingManager = new BookingDataManager('/api/booking');
  
  // 每次页面显示时打印日志
  console.log('页面已加载，初始化BookingDataManager');
});