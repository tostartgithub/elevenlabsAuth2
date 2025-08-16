// Wait for DOM to be loaded
document.addEventListener('DOMContentLoaded', function() {
  // Get UI elements
  const statusElement = document.getElementById('status');
  const lastDetectedElement = document.getElementById('lastDetected');
  const lastSubmittedElement = document.getElementById('lastSubmitted');
  const forceSubmitButton = document.getElementById('forceSubmit');
  const advancedToggle = document.getElementById('advancedToggle');
  const advancedSection = document.getElementById('advancedSection');
  const showInstructionsToggle = document.getElementById('showInstructions');
  const instructionsSection = document.getElementById('instructions');
  const tokenInput = document.getElementById('tokenInput');
  const saveTokenButton = document.getElementById('saveToken');
  
  // Function to format date
  function formatDate(timestamp) {
    if (!timestamp) return 'Never';
    return new Date(timestamp).toLocaleString();
  }
  
  // 添加格式化剩余时间的函数
  function formatRemainingTime(remainingMs) {
    if (remainingMs <= 0) return 'Expired';
    
    const days = Math.floor(remainingMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((remainingMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}天 ${hours}小时`;
    if (hours > 0) return `${hours}小时 ${minutes}分钟`;
    return `${minutes}分钟`;
  }
  
  // Function to update UI with token status
  function updateTokenStatus() {
    chrome.runtime.sendMessage({ action: 'getTokenStatus' }, function(response) {
      if (response.hasToken) {
        // 检查令牌是否过期
        if (response.tokenIsExpired) {
          statusElement.className = 'status error';
          statusElement.textContent = '❌ Token已过期 - 🤖 全自动刷新中...';
        } else if (response.tokenRemainingTime && response.tokenRemainingTime < 30 * 60 * 1000) {
          statusElement.className = 'status error';
          statusElement.textContent = '⚠️ Token即将过期 - 🤖 全自动刷新中...';
        } else {
          statusElement.className = 'status success';
          statusElement.textContent = response.tokenSource === 'is-admin endpoint' ?
            '✅ Token有效 - 🤖 智能监控中 (is-admin端点)' :
            '✅ Token有效 - 🤖 智能监控中 (其他端点)';
        }
        
        lastDetectedElement.textContent = formatDate(response.tokenTimestamp);
        lastSubmittedElement.textContent = response.lastSubmissionTime ? 
          formatDate(response.lastSubmissionTime) : 'Not yet submitted';
        
        const token = response.elevenlabsToken || '';
        const tokenPreview = token ? `${token.substring(0, 10)}...` : 'None';
        
        // 添加或更新过期信息显示
        const statusDiv = document.querySelector('.status-info');
        if (statusDiv) {
          // 添加过期时间显示
          if (!document.getElementById('tokenExpirationRow') && response.tokenExpiration) {
            const expirationRow = document.createElement('p');
            expirationRow.id = 'tokenExpirationRow';
            expirationRow.innerHTML = '<strong>Token过期时间:</strong> <span id="tokenExpiration"></span>';
            statusDiv.appendChild(expirationRow);
            
            const remainingRow = document.createElement('p');
            remainingRow.id = 'tokenRemainingRow';
            remainingRow.innerHTML = '<strong>剩余有效时间:</strong> <span id="tokenRemaining"></span>';
            statusDiv.appendChild(remainingRow);
          }
          
          // 更新过期信息
          if (response.tokenExpiration) {
            const expirationElement = document.getElementById('tokenExpiration');
            const remainingElement = document.getElementById('tokenRemaining');
            
            if (expirationElement) {
              expirationElement.textContent = formatDate(response.tokenExpiration);
            }
            
            if (remainingElement) {
              remainingElement.textContent = formatRemainingTime(response.tokenRemainingTime);
              remainingElement.style.color = response.tokenIsExpired ? '#dc3545' : 
                (response.tokenRemainingTime < 60 * 60 * 1000 ? '#ffc107' : '#28a745'); // 小于1小时显示黄色警告
            }
          }
          
          // 更新其他信息...
          if (!document.getElementById('tokenPreviewRow')) {
            const tokenRow = document.createElement('p');
            tokenRow.id = 'tokenPreviewRow';
            tokenRow.innerHTML = '<strong>Token preview:</strong> <span id="tokenPreview">' + tokenPreview + '</span>';
            statusDiv.appendChild(tokenRow);
          } else {
            document.getElementById('tokenPreview').textContent = tokenPreview;
          }

          // 添加智能比对状态显示
          if (!document.getElementById('smartCompareRow')) {
            const compareRow = document.createElement('p');
            compareRow.id = 'smartCompareRow';
            compareRow.innerHTML = '<strong>智能比对状态:</strong> <span id="smartCompareStatus"></span>';
            statusDiv.appendChild(compareRow);
          }

          const smartCompareElement = document.getElementById('smartCompareStatus');
          if (smartCompareElement) {
            if (response.tokenChanged) {
              smartCompareElement.textContent = '🔄 检测到令牌变化，已提交';
              smartCompareElement.style.color = '#28a745';
            } else {
              smartCompareElement.textContent = '✅ 令牌未变化，减少服务器压力';
              smartCompareElement.style.color = '#6c757d';
            }
          }
        }
      } else {
        statusElement.className = 'status info';
        statusElement.textContent = '🤖 全自动模式启动中 - 正在获取Token...';

        lastDetectedElement.textContent = 'Never';
        lastSubmittedElement.textContent = 'Never';
      }
    });
  }
  
  // Update token status immediately
  updateTokenStatus();
  
  // Force submit token
  forceSubmitButton.addEventListener('click', function() {
    statusElement.className = 'status info';
    statusElement.textContent = 'Submitting token...';
    
    chrome.runtime.sendMessage({ action: 'forceSubmitToken' }, function(response) {
      if (response.success) {
        statusElement.className = 'status success';
        statusElement.textContent = 'Token submitted successfully!';
        updateTokenStatus(); // Update UI
      } else {
        statusElement.className = 'status error';
        statusElement.textContent = 'Error: ' + (response.error || 'Failed to submit token');
      }
    });
  });
  
  // Toggle advanced options
  advancedToggle.addEventListener('click', function() {
    if (advancedSection.style.display === 'block') {
      advancedSection.style.display = 'none';
      advancedToggle.textContent = '+ Show Advanced Options';
    } else {
      advancedSection.style.display = 'block';
      advancedToggle.textContent = '- Hide Advanced Options';
    }
  });
  
  // Toggle instructions
  showInstructionsToggle.addEventListener('click', function() {
    if (instructionsSection.style.display === 'block') {
      instructionsSection.style.display = 'none';
      showInstructionsToggle.textContent = '+ Show Instructions';
    } else {
      instructionsSection.style.display = 'block';
      showInstructionsToggle.textContent = '- Hide Instructions';
    }
  });
  
  // Save manually entered token
  saveTokenButton.addEventListener('click', function() {
    const token = tokenInput.value.trim();
    
    if (!token) {
      statusElement.className = 'status error';
      statusElement.textContent = 'Error: Please enter a token';
      return;
    }
    
    if (!token.startsWith('eyJ')) {
      statusElement.className = 'status error';
      statusElement.textContent = 'Error: Token format is invalid (should start with "eyJ")';
      return;
    }
    
    statusElement.className = 'status info';
    statusElement.textContent = 'Saving and submitting token...';
    
    chrome.runtime.sendMessage({ 
      action: 'setDebugToken', 
      token: token,
      submit: true
    }, function(response) {
      if (response.success) {
        statusElement.className = 'status success';
        statusElement.textContent = 'Token saved and submitted successfully!';
        tokenInput.value = '';
        updateTokenStatus(); // Update UI
      } else {
        statusElement.className = 'status error';
        statusElement.textContent = 'Error: ' + (response.error || 'Failed to save token');
      }
    });
  });
  
  // Listen for token updates from background script
  chrome.runtime.onMessage.addListener(function(message) {
    if (message.action === 'tokenUpdated') {
      updateTokenStatus();
    }
  });
  
  // Add force refresh button
  const refreshButton = document.createElement('button');
  refreshButton.textContent = 'Refresh ElevenLabs Site';
  refreshButton.className = 'button';
  refreshButton.addEventListener('click', function() {
    chrome.runtime.sendMessage({ action: 'forceRefreshElevenLabs' });
    statusElement.className = 'status info';
    statusElement.textContent = 'Refreshing ElevenLabs site...';
    setTimeout(updateTokenStatus, 1000);
  });
  document.querySelector('.container').insertBefore(refreshButton, advancedToggle);

  // Add check token expiration button
  const checkExpirationButton = document.createElement('button');
  checkExpirationButton.textContent = 'Check Token Expiration';
  checkExpirationButton.className = 'button';
  checkExpirationButton.addEventListener('click', function() {
    chrome.runtime.sendMessage({ action: 'checkTokenExpiration' });
    statusElement.className = 'status info';
    statusElement.textContent = 'Checking token expiration...';
    setTimeout(updateTokenStatus, 1000);
  });
  document.querySelector('.container').insertBefore(checkExpirationButton, advancedToggle);
}); 
