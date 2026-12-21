// user.js
// 用户信息管理 - 本地存储
// 支持登录/退出登录，用户信息仅保存在本地

var USER_KEY = 'userInfo';
var ACCOUNT_KEY = 'accountId';

// 默认头像改为本地预置素材（不依赖网络、不触发隐私授权）
var DEFAULT_AVATAR = '/assets/avatars/suit-spade.png';

// ============ 账号 ID（本地唯一身份，用于隔离积分账本） ============
// 关键点：退出登录再登录时 loginTime 会变化，若直接用 loginTime 做命名空间，
// 会造成「每次登录都变新用户 → 重新发放初始积分」。因此单独持久化一个 accountId。
function getAccountId() {
  try {
    var id = wx.getStorageSync(ACCOUNT_KEY);
    if (id) return id;
    var old = null;
    try { old = wx.getStorageSync(USER_KEY); } catch (e) {}
    // 兼容旧版本：老数据的积分命名空间就是 'u' + loginTime，直接沿用，避免老用户积分归零
    id = 'u' + (old && old.loginTime ? old.loginTime : Date.now());
    wx.setStorageSync(ACCOUNT_KEY, id);
    return id;
  } catch (e) {
    return 'guest';
  }
}

// 获取用户信息（未登录返回null）
function getUser() {
  try {
    var user = wx.getStorageSync(USER_KEY);
    return user && user.nickName ? user : null;
  } catch (e) {
    return null;
  }
}

// 保存用户信息
function saveUser(user) {
  var info = {
    nickName: (user && user.nickName) || '扑克学徒',
    avatarUrl: (user && user.avatarUrl) || DEFAULT_AVATAR,
    loginTime: Date.now()
  };
  try {
    wx.setStorageSync(USER_KEY, info);
  } catch (e) {
    console.error('Failed to save user:', e);
  }
  return info;
}

// 是否已登录
function hasLoggedIn() {
  return !!getUser();
}

// 退出登录（保留 accountId，积分与历史不丢失）
function clearUser() {
  try {
    wx.removeStorageSync(USER_KEY);
  } catch (e) {
    console.error('Failed to clear user:', e);
  }
}

// ============ 头像持久化 ============
// chooseAvatar 返回的是临时路径（http://tmp/xxx），重启后失效，
// 必须拷贝到 USER_DATA_PATH 才能长期显示。
function isPersistentPath(p) {
  if (!p) return false;
  if (p.indexOf('/assets/') === 0) return true;
  // 开发者工具下临时路径形如 http://tmp/xxx，真机为 wxfile://tmp_xxx
  if (/^https?:\/\//.test(p)) return p.indexOf('://tmp/') === -1 && p.indexOf('/tmp/') === -1;
  if (p.indexOf(wx.env.USER_DATA_PATH) === 0) return true;
  if (p.indexOf('wxfile://usr') === 0) return true;
  return false;
}

function persistAvatar(tempPath, cb) {
  cb = cb || function () {};
  if (!tempPath) { cb(''); return; }
  if (isPersistentPath(tempPath)) { cb(tempPath); return; }

  var m = /\.([a-zA-Z0-9]+)$/.exec(tempPath);
  var ext = (m && m[1]) ? m[1].toLowerCase() : 'png';
  var dest = wx.env.USER_DATA_PATH + '/avatar_' + getAccountId() + '_' + Date.now() + '.' + ext;

  function done(p) { cb(p || tempPath); }

  try {
    wx.getFileSystemManager().saveFile({
      tempFilePath: tempPath,
      filePath: dest,
      success: function (res) { done(res.savedFilePath || dest); },
      fail: function () {
        // 兜底：部分低版本基础库不支持指定 filePath
        try {
          wx.saveFile({
            tempFilePath: tempPath,
            success: function (r) { done(r.savedFilePath); },
            fail: function () { done(tempPath); }
          });
        } catch (e2) { done(tempPath); }
      }
    });
  } catch (e) {
    done(tempPath);
  }
}

// 校验头像可访问；失效则回落到预置头像
function resolveAvatar(url, cb) {
  cb = cb || function () {};
  if (!url) { cb(DEFAULT_AVATAR); return; }
  if (url.indexOf('/assets/') === 0 || /^https?:\/\//.test(url)) { cb(url); return; }
  try {
    wx.getFileSystemManager().access({
      path: url,
      success: function () { cb(url); },
      fail: function () { cb(DEFAULT_AVATAR); }
    });
  } catch (e) {
    cb(DEFAULT_AVATAR);
  }
}

module.exports = {
  DEFAULT_AVATAR: DEFAULT_AVATAR,
  getAccountId: getAccountId,
  getUser: getUser,
  saveUser: saveUser,
  hasLoggedIn: hasLoggedIn,
  clearUser: clearUser,
  persistAvatar: persistAvatar,
  resolveAvatar: resolveAvatar
};
