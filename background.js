// Configuration
const TARGET_API_URL = 'https://api.us.elevenlabs.io';
const TARGET_ENDPOINT = '/v1/workspace/is-admin'; // Specific endpoint to target
const BACKEND_API_URL = 'https://movieflow.api.huiying.video/common/submit-elevenlabs-bearer';
const CHECK_INTERVAL_MINUTES = 10; // How often to check if we need to submit token
const REFRESH_INTERVAL_SECONDS = 60; // How often to refresh the ElevenLabs site (every 60 seconds)
const TOKEN_EXPIRATION_CHECK_MINUTES = 2; // How often to check token expiration (every 2 minutes)
const TOKEN_REFRESH_THRESHOLD_MINUTES = 30; // Refresh token when less than 30 minutes remaining
const ELEVENLABS_URL = 'https://elevenlabs.io/app/home';

// Store the latest bearer token
let latestBearerToken = '';
let previousBearerToken = '';
let lastSubmissionTime = 0;
let lastRefreshTime = 0;

// Debug mode - set to true to see more console logs
const DEBUG = true;

function debug(...args) {
  if (DEBUG) {
    console.log(...args);
  }
}

function parseJWT(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    
    return JSON.parse(jsonPayload);
  } catch (error) {
    debug('Error parsing JWT:', error);
    return null;
  }
}

function getTokenExpirationInfo(token) {
  const payload = parseJWT(token);
  if (!payload || !payload.exp) {
    return null;
  }
  
  const expirationTime = payload.exp * 1000; // 转换为毫秒
  const currentTime = Date.now();
  const remainingTime = expirationTime - currentTime;
  
  return {
    expirationTime,
    remainingTime,
    isExpired: remainingTime <= 0
  };
}

function cleanToken(rawToken) {
  let token = rawToken;
  
  // 去掉 b' 前缀和结尾的引号
  if (token.startsWith("b'") && token.endsWith("'")) {
    token = token.slice(2, -1);
  }
  
  // 去掉单独的引号包围
  if (token.startsWith("'") && token.endsWith("'")) {
    token = token.slice(1, -1);
  }
  
  // 去掉双引号包围
  if (token.startsWith('"') && token.endsWith('"')) {
    token = token.slice(1, -1);
  }
  
  return token;
}

// 智能比对函数：只有在令牌真正变化时才提交到后端
function checkAndSubmitTokenIfChanged(newToken, expirationInfo, detectionTime) {
  // 从存储中获取上次提交的令牌信息
  chrome.storage.local.get(['lastSubmittedToken', 'lastSubmissionTime'], (data) => {
    const lastSubmittedToken = data.lastSubmittedToken || '';
    const lastSubmissionTime = data.lastSubmissionTime || 0;
    const timeSinceLastSubmission = Date.now() - lastSubmissionTime;
    const hoursSinceLastSubmission = Math.floor(timeSinceLastSubmission / (1000 * 60 * 60));

    console.log(`[${detectionTime}] 🔍 智能比对检查:`);
    console.log(`[${detectionTime}] 新令牌 (前10位):`, newToken.substring(0, 10) + '...');
    console.log(`[${detectionTime}] 上次提交令牌 (前10位):`, lastSubmittedToken ? lastSubmittedToken.substring(0, 10) + '...' : '无');
    console.log(`[${detectionTime}] 距离上次提交:`, hoursSinceLastSubmission, '小时');

    // 检查是否需要提交的条件
    const tokenChanged = newToken !== lastSubmittedToken;
    const longTimeSinceSubmission = timeSinceLastSubmission > 24 * 60 * 60 * 1000; // 超过24小时
    const firstTimeSubmission = !lastSubmittedToken;

    if (tokenChanged) {
      console.log(`[${detectionTime}] ✅ 令牌已变更，需要提交到后端`);
      submitTokenToBackend(newToken, expirationInfo);

      // 保存这次提交的令牌，用于下次比对
      chrome.storage.local.set({
        'lastSubmittedToken': newToken,
        'lastSubmissionTime': Date.now()
      });
    } else if (longTimeSinceSubmission && !firstTimeSubmission) {
      console.log(`[${detectionTime}] ⏰ 令牌未变更，但距离上次提交超过24小时，重新提交`);
      submitTokenToBackend(newToken, expirationInfo);

      // 更新提交时间
      chrome.storage.local.set({
        'lastSubmissionTime': Date.now()
      });
    } else {
      console.log(`[${detectionTime}] ⏭️ 令牌未变更且提交时间未超时，跳过提交（减少服务器压力）`);
    }
  });
}

// Initialize and check for stored token
chrome.storage.local.get(['elevenlabsToken', 'tokenTimestamp', 'lastSubmissionTime', 'lastRefreshTime'], (data) => {
  debug('Initializing extension with stored data:', data);
  if (data.elevenlabsToken) {
    latestBearerToken = data.elevenlabsToken;
    previousBearerToken = data.elevenlabsToken; // Initialize previous token with the latest one
    debug('Found stored token:', latestBearerToken.substring(0, 5) + '...');
    
    if (data.lastSubmissionTime) {
      lastSubmissionTime = data.lastSubmissionTime;
    }
    
    if (data.lastRefreshTime) {
      lastRefreshTime = data.lastRefreshTime;
    }
  }
});

// Intercept requests to find ElevenLabs API token
chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    // Primary focus: target the is-admin endpoint
    if (details.url.includes(TARGET_API_URL + TARGET_ENDPOINT)) {
      debug('Intercepted target endpoint request:', details.url);
      
      // Find Authorization header
      const authHeader = details.requestHeaders.find(header => 
        header.name.toLowerCase() === 'authorization'
      );

      if (authHeader && authHeader.value.startsWith('Bearer ')) {
        const rawToken = authHeader.value.substring(7); // Remove 'Bearer ' prefix
        const token = cleanToken(rawToken); // 清理令牌格式
        debug('Found Bearer token from target endpoint:', token.substring(0, 10) + '...');
        
        // Compare with previous token
        if (token !== latestBearerToken) {
          const detectionTime = new Date().toLocaleString();
          console.log(`[${detectionTime}] 🔍 检测到新的ElevenLabs令牌`);
          console.log(`[${detectionTime}] 来源: is-admin endpoint`);
          console.log(`[${detectionTime}] 原始令牌:`, rawToken.substring(0, 20) + '...');
          console.log(`[${detectionTime}] 清理后令牌 (前10位):`, token.substring(0, 10) + '...');
          console.log(`[${detectionTime}] 旧令牌 (前10位):`, latestBearerToken ? latestBearerToken.substring(0, 10) + '...' : '无');

          // 解析令牌过期信息
          const expirationInfo = getTokenExpirationInfo(token);

          if (expirationInfo) {
            console.log(`[${detectionTime}] 令牌过期时间:`, new Date(expirationInfo.expirationTime).toLocaleString());
            console.log(`[${detectionTime}] 剩余有效时间:`, Math.floor(expirationInfo.remainingTime / 1000 / 60), '分钟');
            console.log(`[${detectionTime}] 令牌状态:`, expirationInfo.isExpired ? '已过期' : '有效');
          }

          // 存储令牌和过期信息
          const tokenData = {
            'elevenlabsToken': token,
            'tokenTimestamp': Date.now(),
            'tokenSource': 'is-admin endpoint'
          };

          if (expirationInfo) {
            tokenData.tokenExpiration = expirationInfo.expirationTime;
            tokenData.tokenRemainingTime = expirationInfo.remainingTime;
            tokenData.tokenIsExpired = expirationInfo.isExpired;
          }

          chrome.storage.local.set(tokenData);
          console.log(`[${detectionTime}] 令牌已保存到本地存储`);

          // 存储前一个令牌并更新当前令牌
          previousBearerToken = latestBearerToken;
          latestBearerToken = token;

          // 通知弹窗更新
          chrome.runtime.sendMessage({ action: 'tokenUpdated' });
          console.log(`[${detectionTime}] 已通知弹窗更新`);

          // 检查是否需要提交到后端（智能比对）
          checkAndSubmitTokenIfChanged(token, expirationInfo, detectionTime);
        } else {
          debug('Token unchanged, not submitting');
        }
        
        // Log full details for debugging
        debug('Request headers for is-admin endpoint:', JSON.stringify(details.requestHeaders));
      }
    }
    // Fallback: still check other ElevenLabs requests
    else if (details.url.includes('elevenlabs.io')) {
      debug('Intercepted other ElevenLabs request:', details.url);
      
      // Find Authorization header
      const authHeader = details.requestHeaders.find(header => 
        header.name.toLowerCase() === 'authorization'
      );

      if (authHeader && authHeader.value.startsWith('Bearer ')) {
        const rawToken = authHeader.value.substring(7); // Remove 'Bearer ' prefix
        const token = cleanToken(rawToken); // 清理令牌格式
        debug('Found Bearer token from other request:', token.substring(0, 5) + '...');
        
        // Compare with previous token
        if (token !== latestBearerToken) {
          const detectionTime = new Date().toLocaleString();
          console.log(`[${detectionTime}] 检测到来自其他端点的新ElevenLabs令牌`);
          console.log(`[${detectionTime}] 旧令牌:`, previousBearerToken ? previousBearerToken.substring(0, 10) + '...' : 'none');
          console.log(`[${detectionTime}] 新令牌:`, token.substring(0, 10) + '...');

          // Store previous token before updating
          previousBearerToken = latestBearerToken;
          latestBearerToken = token;

          // Store in Chrome's storage for persistence
          chrome.storage.local.set({
            'elevenlabsToken': token,
            'tokenTimestamp': Date.now(),
            'tokenSource': 'other endpoint'
          });

          // Notify any open popups
          chrome.runtime.sendMessage({ action: 'tokenUpdated' });

          // 检查是否需要提交到后端（智能比对）
          const expirationInfo = getTokenExpirationInfo(token);
          checkAndSubmitTokenIfChanged(token, expirationInfo, detectionTime);
        } else {
          debug('Token unchanged, not submitting');
        }
      }
    }
    return { requestHeaders: details.requestHeaders };
  },
  { urls: ["<all_urls>"] },
  ['requestHeaders']
);

// Set up alarms for periodic checks
chrome.alarms.create('tokenSubmissionCheck', {
  periodInMinutes: CHECK_INTERVAL_MINUTES
});

// Set up alarm for frequent refreshes (every 30 seconds)
chrome.alarms.create('refreshElevenLabsCheck', {
  periodInMinutes: REFRESH_INTERVAL_SECONDS / 60
});

// Set up alarm for token expiration checks (every 2 minutes for more responsive auto-refresh)
chrome.alarms.create('tokenExpirationCheck', {
  periodInMinutes: TOKEN_EXPIRATION_CHECK_MINUTES
});

// Listen for the alarms
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'tokenSubmissionCheck') {
    debug('Alarm triggered: checking if we need to submit token');
    checkAndSubmitToken();
  } else if (alarm.name === 'refreshElevenLabsCheck') {
    debug('Alarm triggered: refreshing ElevenLabs site to get fresh token');
    refreshElevenLabsSite();
  } else if (alarm.name === 'tokenExpirationCheck') {
    debug('Alarm triggered: checking token expiration');
    checkTokenExpiration();
  }
});

// Function to check if we should submit the token again
function checkAndSubmitToken() {
  const checkTime = new Date().toLocaleString();
  console.log(`[${checkTime}] 🔄 执行定期令牌检查...`);

  chrome.storage.local.get(['elevenlabsToken', 'tokenTimestamp', 'lastSubmissionTime'], (data) => {
    const currentTime = Date.now();
    const timeSinceLastSubmission = data.lastSubmissionTime ? currentTime - data.lastSubmissionTime : Infinity;
    const hoursSinceLastSubmission = Math.floor(timeSinceLastSubmission / (1000 * 60 * 60));

    console.log(`[${checkTime}] 当前令牌:`, data.elevenlabsToken ? data.elevenlabsToken.substring(0, 10) + '...' : '无');
    console.log(`[${checkTime}] 上次提交时间:`, data.lastSubmissionTime ? new Date(data.lastSubmissionTime).toLocaleString() : '从未提交');
    console.log(`[${checkTime}] 距离上次提交:`, hoursSinceLastSubmission, '小时');

    // Check if current token is expired
    if (data.elevenlabsToken) {
      const expirationInfo = getTokenExpirationInfo(data.elevenlabsToken);
      if (expirationInfo && expirationInfo.isExpired) {
        console.log(`[${checkTime}] ⚠️ 令牌已过期，触发刷新获取新令牌...`);
        refreshElevenLabsSiteForNewToken();
        return;
      }

      // Check if token will expire soon (within 10 minutes)
      if (expirationInfo && expirationInfo.remainingTime < 10 * 60 * 1000) {
        console.log(`[${checkTime}] ⚠️ 令牌即将过期（${Math.floor(expirationInfo.remainingTime / 1000 / 60)}分钟），预防性刷新...`);
        refreshElevenLabsSiteForNewToken();
        return;
      }
    }

    // 使用智能比对检查是否需要提交
    if (data.elevenlabsToken) {
      const expirationInfo = getTokenExpirationInfo(data.elevenlabsToken);
      console.log(`[${checkTime}] 🔍 执行智能比对检查...`);
      checkAndSubmitTokenIfChanged(data.elevenlabsToken, expirationInfo, checkTime);
    } else {
      console.log(`[${checkTime}] ⏳ 无令牌可检查`);
    }
  });
}

// Function to refresh the ElevenLabs site to get a fresh token (regular refresh)
function refreshElevenLabsSite() {
  const currentTime = Date.now();
  const formattedTime = new Date(currentTime).toLocaleString();

  // Regular refresh every 30 seconds
  console.log(`[${formattedTime}] 定期刷新ElevenLabs网站以获取新令牌`);

  // First check if there's an existing ElevenLabs tab
  chrome.tabs.query({url: "*://elevenlabs.io/*"}, (tabs) => {
    if (tabs.length > 0) {
      // Found an existing tab, refresh it
      chrome.tabs.reload(tabs[0].id);
      console.log(`[${formattedTime}] 刷新现有ElevenLabs标签页 (ID: ${tabs[0].id})`);
    } else {
      // No existing tab, create a new one
      chrome.tabs.create({url: ELEVENLABS_URL, active: false}, (tab) => {
        console.log(`[${formattedTime}] 创建新的ElevenLabs标签页 (ID: ${tab.id})`);

        // Set a timeout to close the tab after 15 seconds
        setTimeout(() => {
          const closeTime = new Date(Date.now()).toLocaleString();
          chrome.tabs.remove(tab.id);
          console.log(`[${closeTime}] 15秒后关闭ElevenLabs标签页 (ID: ${tab.id})`);
        }, 15000);
      });
    }

    // Update last refresh time
    lastRefreshTime = currentTime;
    chrome.storage.local.set({ 'lastRefreshTime': lastRefreshTime });
    console.log(`[${formattedTime}] 更新最后刷新时间: ${formattedTime}`);
  });
}

// Function to refresh ElevenLabs site specifically for getting new token when expired
function refreshElevenLabsSiteForNewToken() {
  const currentTime = Date.now();
  const formattedTime = new Date(currentTime).toLocaleString();

  console.log(`[${formattedTime}] 🔄 自动刷新ElevenLabs获取新令牌...`);

  // 定义多个页面URL以确保触发API调用
  const elevenlabsPages = [
    'https://elevenlabs.io/app/home',
    'https://elevenlabs.io/app/voice-lab',
    'https://elevenlabs.io/app/speech-synthesis',
    'https://elevenlabs.io/app/projects'
  ];

  // First check if there's an existing ElevenLabs tab
  chrome.tabs.query({url: "*://elevenlabs.io/*"}, (tabs) => {
    if (tabs.length > 0) {
      // Found an existing tab, use it for smart refresh
      const existingTab = tabs[0];
      console.log(`[${formattedTime}] 找到现有ElevenLabs标签页，执行智能刷新 (ID: ${existingTab.id})`);

      // 智能刷新策略：访问多个页面以确保触发API调用
      let pageIndex = 0;
      const navigateToNextPage = () => {
        if (pageIndex < elevenlabsPages.length) {
          chrome.tabs.update(existingTab.id, {url: elevenlabsPages[pageIndex]});
          console.log(`[${formattedTime}] 导航到页面 ${pageIndex + 1}/${elevenlabsPages.length}: ${elevenlabsPages[pageIndex]}`);
          pageIndex++;

          // 等待3秒后导航到下一个页面
          setTimeout(navigateToNextPage, 3000);
        } else {
          console.log(`[${formattedTime}] 完成所有页面导航，等待API调用触发`);
        }
      };

      // 开始导航
      navigateToNextPage();

    } else {
      // No existing tab, create a new one with automatic navigation
      console.log(`[${formattedTime}] 未找到现有标签页，创建新标签页进行自动导航`);
      chrome.tabs.create({url: elevenlabsPages[0], active: false}, (tab) => {
        console.log(`[${formattedTime}] 创建新的ElevenLabs标签页 (ID: ${tab.id})`);

        // 自动导航到不同页面
        let pageIndex = 1;
        const autoNavigate = () => {
          if (pageIndex < elevenlabsPages.length) {
            setTimeout(() => {
              chrome.tabs.update(tab.id, {url: elevenlabsPages[pageIndex]});
              console.log(`[${formattedTime}] 自动导航到页面 ${pageIndex + 1}/${elevenlabsPages.length}: ${elevenlabsPages[pageIndex]}`);
              pageIndex++;
              autoNavigate();
            }, 4000);
          } else {
            // 所有页面访问完毕，30秒后关闭标签页
            setTimeout(() => {
              const closeTime = new Date(Date.now()).toLocaleString();
              chrome.tabs.remove(tab.id);
              console.log(`[${closeTime}] 自动导航完成，关闭ElevenLabs标签页 (ID: ${tab.id})`);
            }, 30000);
          }
        };

        autoNavigate();
      });
    }

    // Update last refresh time
    lastRefreshTime = currentTime;
    chrome.storage.local.set({ 'lastRefreshTime': lastRefreshTime });
    console.log(`[${formattedTime}] 更新最后刷新时间: ${formattedTime}`);
  });
}

// Function to specifically check token expiration
function checkTokenExpiration() {
  const checkTime = new Date().toLocaleString();
  console.log(`[${checkTime}] 🕐 执行自动令牌过期检查...`);

  chrome.storage.local.get(['elevenlabsToken', 'tokenTimestamp', 'lastAutoRefreshTime'], (data) => {
    if (!data.elevenlabsToken) {
      console.log(`[${checkTime}] 无令牌，触发自动刷新以获取令牌`);
      refreshElevenLabsSiteForNewToken();
      return;
    }

    const expirationInfo = getTokenExpirationInfo(data.elevenlabsToken);
    if (!expirationInfo) {
      console.log(`[${checkTime}] 无法解析令牌过期信息，触发刷新`);
      refreshElevenLabsSiteForNewToken();
      return;
    }

    const minutesRemaining = Math.floor(expirationInfo.remainingTime / 1000 / 60);
    console.log(`[${checkTime}] 令牌剩余时间: ${minutesRemaining} 分钟`);

    // 防止频繁刷新：检查上次自动刷新时间
    const currentTime = Date.now();
    const lastAutoRefresh = data.lastAutoRefreshTime || 0;
    const timeSinceLastRefresh = currentTime - lastAutoRefresh;
    const minutesSinceLastRefresh = Math.floor(timeSinceLastRefresh / 1000 / 60);

    // If token is expired, refresh immediately
    if (expirationInfo.isExpired) {
      if (timeSinceLastRefresh > 5 * 60 * 1000) { // 至少5分钟间隔
        console.log(`[${checkTime}] ❌ 令牌已过期，立即自动刷新获取新令牌`);
        refreshElevenLabsSiteForNewToken();
        chrome.storage.local.set({ 'lastAutoRefreshTime': currentTime });
      } else {
        console.log(`[${checkTime}] ❌ 令牌已过期，但距离上次刷新仅${minutesSinceLastRefresh}分钟，等待中...`);
      }
    }
    // If token will expire within threshold, refresh proactively
    else if (expirationInfo.remainingTime < TOKEN_REFRESH_THRESHOLD_MINUTES * 60 * 1000) {
      if (timeSinceLastRefresh > 10 * 60 * 1000) { // 至少10分钟间隔
        console.log(`[${checkTime}] ⚠️ 令牌将在 ${minutesRemaining} 分钟内过期，预防性自动刷新`);
        refreshElevenLabsSiteForNewToken();
        chrome.storage.local.set({ 'lastAutoRefreshTime': currentTime });
      } else {
        console.log(`[${checkTime}] ⚠️ 令牌即将过期，但距离上次刷新仅${minutesSinceLastRefresh}分钟，等待中...`);
      }
    } else {
      console.log(`[${checkTime}] ✅ 令牌仍然有效，剩余 ${minutesRemaining} 分钟，无需刷新`);
    }
  });
}

// Function to submit token to backend
function submitTokenToBackend(token, expirationInfo = null) {
  const timestamp = new Date().toLocaleString();
  
  console.log(`[${timestamp}] ========== 开始提交令牌到后端 ==========`);
  console.log(`[${timestamp}] Token (前10位):`, token.substring(0, 10) + '...');
  console.log(`[${timestamp}] 后端API地址:`, BACKEND_API_URL);
  
  const payload = { 
    bearer: token,
    timestamp: Date.now()
  };
  
  // 添加过期信息到payload
  if (expirationInfo) {
    payload.expirationTime = expirationInfo.expirationTime;
    payload.remainingTime = expirationInfo.remainingTime;
    payload.isExpired = expirationInfo.isExpired;
    
    console.log(`[${timestamp}] 令牌过期时间:`, new Date(expirationInfo.expirationTime).toLocaleString());
    console.log(`[${timestamp}] 剩余有效时间:`, Math.floor(expirationInfo.remainingTime / 1000 / 60), '分钟');
    console.log(`[${timestamp}] 是否已过期:`, expirationInfo.isExpired ? '是' : '否');
  } else {
    console.log(`[${timestamp}] 未能解析令牌过期信息`);
  }
  
  console.log(`[${timestamp}] 请求载荷:`, JSON.stringify(payload, null, 2));
  console.log(`[${timestamp}] 发送POST请求...`);
  
  return fetch(BACKEND_API_URL, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  })
  .then(response => {
    const responseTimestamp = new Date().toLocaleString();
    console.log(`[${responseTimestamp}] 收到后端响应:`);
    console.log(`[${responseTimestamp}] 响应状态:`, response.status, response.statusText);
    console.log(`[${responseTimestamp}] 响应头:`, Object.fromEntries(response.headers.entries()));
    
    if (response.ok) {
      console.log(`[${responseTimestamp}] ✅ 令牌提交成功!`);
      lastSubmissionTime = Date.now();
      chrome.storage.local.set({ 'lastSubmissionTime': lastSubmissionTime });
      return response.json();
    } else {
      console.error(`[${responseTimestamp}] ❌ 后端返回错误状态:`, response.status);
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
  })
  .then(data => {
    const successTimestamp = new Date().toLocaleString();
    console.log(`[${successTimestamp}] 后端响应数据:`, JSON.stringify(data, null, 2));
    console.log(`[${successTimestamp}] ========== 令牌提交完成 ==========`);
    return { success: true, data };
  })
  .catch(error => {
    const errorTimestamp = new Date().toLocaleString();
    console.error(`[${errorTimestamp}] ❌ 提交令牌时发生错误:`);
    console.error(`[${errorTimestamp}] 错误类型:`, error.name);
    console.error(`[${errorTimestamp}] 错误信息:`, error.message);
    console.error(`[${errorTimestamp}] 错误堆栈:`, error.stack);
    console.log(`[${errorTimestamp}] ========== 令牌提交失败 ==========`);
    return { success: false, error: error.message };
  });
}

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'forceSubmitToken') {
    const forceSubmitTime = new Date().toLocaleString();
    console.log(`[${forceSubmitTime}] 🔧 收到手动提交令牌请求`);
    
    chrome.storage.local.get(['elevenlabsToken'], (data) => {
      if (data.elevenlabsToken) {
        console.log(`[${forceSubmitTime}] 找到存储的令牌，执行强制提交（跳过智能比对）...`);
        const expirationInfo = getTokenExpirationInfo(data.elevenlabsToken);
        submitTokenToBackend(data.elevenlabsToken, expirationInfo)
          .then(result => {
            console.log(`[${forceSubmitTime}] 手动提交结果:`, result.success ? '成功' : '失败');

            // 强制提交成功后，更新最后提交的令牌记录
            if (result.success) {
              chrome.storage.local.set({
                'lastSubmittedToken': data.elevenlabsToken,
                'lastSubmissionTime': Date.now()
              });
            }

            sendResponse(result);
          });
        return true; // Indicates async response
      } else {
        console.error(`[${forceSubmitTime}] ❌ 未找到可提交的令牌`);
        sendResponse({ success: false, error: 'No token available' });
      }
    });
    return true;
  } else if (message.action === 'getTokenStatus') {
    // Return current token status to popup
    chrome.storage.local.get([
      'elevenlabsToken', 'tokenTimestamp', 'lastSubmissionTime',
      'lastRefreshTime', 'tokenSource', 'tokenExpiration',
      'tokenRemainingTime', 'tokenIsExpired', 'lastSubmittedToken'
    ], (data) => {
      // 如果有令牌，重新计算剩余时间
      let currentExpirationInfo = null;
      if (data.elevenlabsToken) {
        currentExpirationInfo = getTokenExpirationInfo(data.elevenlabsToken);
      }
      
      // 检查令牌是否与上次提交的不同
      const tokenChanged = data.elevenlabsToken !== data.lastSubmittedToken;

      sendResponse({
        hasToken: !!data.elevenlabsToken,
        elevenlabsToken: data.elevenlabsToken || '',
        tokenTimestamp: data.tokenTimestamp || 0,
        lastSubmissionTime: data.lastSubmissionTime || 0,
        lastRefreshTime: data.lastRefreshTime || 0,
        tokenSource: data.tokenSource || 'unknown',
        tokenExpiration: currentExpirationInfo ? currentExpirationInfo.expirationTime : (data.tokenExpiration || null),
        tokenRemainingTime: currentExpirationInfo ? currentExpirationInfo.remainingTime : (data.tokenRemainingTime || null),
        tokenIsExpired: currentExpirationInfo ? currentExpirationInfo.isExpired : (data.tokenIsExpired || false),
        tokenChanged: tokenChanged,
        lastSubmittedToken: data.lastSubmittedToken || ''
      });
    });
    return true; // Indicates async response
  } else if (message.action === 'setDebugToken') {
    // For testing purposes - manually set a token
    const rawToken = message.token;
    const token = cleanToken(rawToken); // 清理令牌格式
    
    if (token && token.length > 10) {
      console.log('手动设置令牌:');
      console.log('原始输入:', rawToken.substring(0, 20) + '...');
      console.log('清理后:', token.substring(0, 20) + '...');
      
      // Store previous token before updating
      previousBearerToken = latestBearerToken;
      latestBearerToken = token;
      
      // 解析令牌过期信息
      const expirationInfo = getTokenExpirationInfo(token);
      
      const tokenData = { 
        'elevenlabsToken': token, 
        'tokenTimestamp': Date.now(),
        'tokenSource': 'manually entered'
      };
      
      if (expirationInfo) {
        tokenData.tokenExpiration = expirationInfo.expirationTime;
        tokenData.tokenRemainingTime = expirationInfo.remainingTime;
        tokenData.tokenIsExpired = expirationInfo.isExpired;
      }
      
      chrome.storage.local.set(tokenData);
      sendResponse({ success: true });

      // Maybe also submit it (使用智能比对)
      if (message.submit) {
        const manualSetTime = new Date().toLocaleString();
        checkAndSubmitTokenIfChanged(token, expirationInfo, manualSetTime);
      }
    } else {
      sendResponse({ success: false, error: 'Invalid token format' });
    }
    return true;
  } else if (message.action === 'forceRefreshElevenLabs') {
    // Force refresh the ElevenLabs site
    refreshElevenLabsSite();
    sendResponse({ success: true });
    return true;
  } else if (message.action === 'checkTokenExpiration') {
    // Check token expiration and refresh if needed
    checkTokenExpiration();
    sendResponse({ success: true });
    return true;
  }
});

// Initialize extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('🚀 ElevenLabs Token Extractor 已安装 - 启动全自动令牌管理');
  debug('Extension installed - starting automatic token management');

  // 立即检查现有令牌状态
  checkAndSubmitToken();

  // 立即检查令牌过期状态
  setTimeout(() => {
    checkTokenExpiration();
  }, 2000);

  // 启动自动刷新以获取初始令牌
  setTimeout(() => {
    refreshElevenLabsSiteForNewToken();
  }, 5000);

  console.log('✅ 全自动令牌管理系统已启动');
});

// 当扩展启动时也执行相同的初始化
chrome.runtime.onStartup.addListener(() => {
  console.log('🔄 ElevenLabs Token Extractor 启动 - 恢复全自动令牌管理');

  // 启动时立即检查令牌状态
  setTimeout(() => {
    checkTokenExpiration();
  }, 3000);

  console.log('✅ 全自动令牌管理系统已恢复');
});
