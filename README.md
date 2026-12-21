# DPGTO · 德州扑克 GTO 策略训练小程序

微信原生小程序（WXML / WXSS / JS），面向德州扑克爱好者，提供 GTO 策略教学、人机对战、手牌范围查询与训练统计分析。中文 / English 双语。

## 功能

- **训练**：翻前 / 翻后策略题，起手牌力与 EV 解析，连胜与积分
- **学习中心**：分等级课程 + 位置图解 + 下注尺度图解
- **策略工具**：EV 计算器、 equity 模拟、手牌范围表、保险决策
- **人机对战**：9 人桌，8 位不同打法风格的 AI，全下跑马、摊牌亮牌、GTO 建议条
- **统计 / 报告**：训练数据雷达图、薄弱项、学习报告（积分解锁）
- **设置**：难度 / 阶段 / 深度配置、双语切换、激励视频积分

## 本地运行

1. 安装 [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
2. 导入本项目目录（选择「导入项目」，AppID 使用你自己的测试号或正式 AppID）
3. `project.config.json` 中的 `appid` 为占位，请按你的账号修改
4. 编译预览；修改 JS / WXML / WXSS 后建议「清缓存 → 全部清除」再编译

## 目录

```
app.js / app.json / app.wxss   小程序入口与全局配置
pages/                         12 个页面（home/learn/lesson/practice/match/...）
components/                    自定义组件
custom-tab-bar/                自定义底部导航（双语）
utils/                         本地化、存储、积分、课程、GTO 引擎等
assets/                        图标与图片
cloudfunctions/                云函数占位（虚拟支付预留，当前未启用）
```

## 说明

- `project.private.config.json`、`.workbuddy/`、历史 Android/iOS 工程均未纳入版本控制（见 `.gitignore`）
- `config.js` 与云函数中涉及 AppKey / 云环境 ID 的字段均为空占位；接入虚拟支付时需在 MP 后台配置并填入
- 详细开发记录见 `小程序项目档案.md`
