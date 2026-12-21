// learnProgress.js
// 课程学习进度（本地）
//
// 只记录「打开过哪些课」和「最近一次打开的课」，用于：
// 1) 各课程组显示 3/6 已学
// 2) 学习页顶部「继续学习」入口
//
// 存储结构：{ visited: { 'b1-cards': 1699999999999, ... }, last: { levelId, lessonId, at } }

var KEY = 'learnProgress';

function read() {
  try {
    var v = wx.getStorageSync(KEY);
    if (!v || typeof v !== 'object') return { visited: {}, last: null };
    if (!v.visited || typeof v.visited !== 'object') v.visited = {};
    return v;
  } catch (e) {
    return { visited: {}, last: null };
  }
}

function write(state) {
  try {
    wx.setStorageSync(KEY, state);
  } catch (e) {
    console.error('learnProgress write failed:', e);
  }
}

// 打开一节课程时调用
function markVisited(levelId, lessonId) {
  if (!lessonId) return;
  var state = read();
  state.visited[lessonId] = Date.now();
  state.last = { levelId: levelId || '', lessonId: lessonId, at: Date.now() };
  write(state);
}

function getVisitedMap() {
  return read().visited;
}

function isVisited(lessonId) {
  return !!read().visited[lessonId];
}

function getLast() {
  return read().last;
}

function getVisitedCount() {
  return Object.keys(read().visited).length;
}

function clear() {
  try { wx.removeStorageSync(KEY); } catch (e) {}
}

module.exports = {
  markVisited: markVisited,
  getVisitedMap: getVisitedMap,
  isVisited: isVisited,
  getLast: getLast,
  getVisitedCount: getVisitedCount,
  clear: clear
};
