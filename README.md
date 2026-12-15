# 东方幻想乡知识库 · Gensokyo

一个中文东方 Project 同人资料库。可以从一位角色查到她的登场作品，也可以顺着人物关系看一场异变，再去地图上找故事发生的地方。

**非官方二次创作** · [查资料](CATALOG.md) · [看出处和使用范围](NOTICE.md) · [提交纠错](CONTRIBUTING.md)

## ⚠️ 重要免责与边界声明（使用/讨论前必读）

1. **非官方性质与二创边界**
   - 本仓库所有内容均为爱好者基于公开资料整理的**同人参考数据库**，**不代表上海爱丽丝幻乐团（ZUN）官方立场，亦非官方设定集**。
2. **「原著考据」与「系统化二设」严格区分**
   - **原著考据部分**（`characters/` 角色档案、`factions/03_...名录调查报告`、战力库中的原作战绩与能力机制）尽量保留了 `[出典:XX]` 与原著/THBWiki 来源链。
   - **系统化扩展部分**（`power-system/` 中的战力阶梯表/百级标定/三大体系设计、`factions/` 中的 20 势力权益与声望规则、`calendar/` 中的岁时历法整合）属于**为了方便同人创作、RPG/TRPG 数值平衡与互动推演而设计的同人建模框架（Homebrew / System Design）**，**绝非原作设定**。
3. **关于「战力」「对抗」「人际关系」的防引战声明**
   - 东方 Project 原作存在**符卡规则**限制，ZUN 本人也从未发布过任何官方“战力排行榜”或“实力数值表”。
   - `power-system/` 内的所有战力分级、定位、对抗关系与胜负推演，**仅用于创作/游戏数值参照，不代表任何角色之间的绝对强弱或必胜/必败关系**，更无意贬低或吹捧任何角色。
   - 角色档案中的关系与能力描述受限于资料整理视角及 Wiki 汇编版本，如与您的理解不同，请以原作第一手文本为准。
4. **讨论规范（谢绝论战与骚扰）**
   - 本仓库仅作资料沉淀与技术分享用途。**谢绝任何形式的战力论战、角色拉踩、CP 党争、无根据指责及邮件/私信骚扰**。
   - 若您发现**原著出典错误、错别字或引用缺失**，欢迎附带**原作作品名/对话/出版物出处**提交 Issue 或 PR 理性指正；纯主观的“我觉得某某应该更强/更弱”类议题将不予受理或直接关闭。

本项目**仅作非盈利同人整理、技术研究与创作辅助用途**，按「原样（AS-IS）」提供，整理者不对因使用本资料而产生的任何衍生争议承担责任。 详见[来源与使用范围](NOTICE.md)。

---

![幻想乡山水卷，同人构图，AI 生成](locations/atlas/landscape-v1.png)

## 先逛一圈

在仓库首页点 **Code → Download ZIP**，解压后双击下表中的文件。用浏览器就能打开，无需安装程序。GitHub 的文件预览只显示源码。

| 想做什么 | 打开哪个文件 | 试试看 |
|---|---|---|
| [看人物关系](constellation/README.md) | `constellation/index.html` | 从博丽灵梦开始，找一条通向雾雨魔理沙的关系路径，查看沿途的依据。 |
| [规划一段旅程](locations/network/README.md) | `locations/network/index.html` | 从人间之里出发，切换移动方式，看看哪些地方还能到达。 |
| [看地域绘卷](locations/atlas/README.md) | `locations/atlas/gallery.html` | 搜索红魔馆，在画中找入口。另有[魔界分册](locations/atlas/makai.html)。 |

只看星图可以单独下载 [index.html](constellation/index.html)。跨页跳转和地图需要完整目录。

## 从一条记录开始

打开[博丽灵梦的档案](characters/人物/博丽灵梦.json)，查找 `人际关系`，先看 `来源级别`，再沿 `依据` 和[来源表](characters/SOURCES.md)回查。碰到同名人物，先核对[别名映射](characters/别名映射.json)和初登场作品。

- **原作线索**有作品或出版物可查。分级反映整理者的判断，引用时请核对原文。
- **Wiki 汇编与待核实内容**适合找线索。人物关系共 375 条，标为 A 原作的有 271 条，B Wiki 汇编 101 条，C 同人或待核实 3 条。星图只选取其中一部分，还包含单独标注的对抗关系。
- **同人设计**包括路线、绘卷坐标、节庆安排、声望与战力数值。文中《幻想乡浮生》是使用这些规则的同人创作项目。路线可达性和数值高低只在相应规则下成立。

## 资料入口

| 主题 | 内容 |
|---|---|
| [人物](characters/README.md) · [星图](constellation/README.md) | 179 份独立档案和 21 份组合或合集，共 200 份。星图展示 179 颗人物星。 |
| [地点](locations/README.md) · [魔界专题](makai/README.md) | 主库按 55 个地点归档。行旅手册把入口、子区域等细分为 141 个标记地点，分布在 34 卷画中。 |
| [异变编年](incidents/incidents.md) · [术语](glossary/glossary.md) | 33 项事件与 18 个基础词条。 |
| [势力](factions/README.md) · [岁时录](calendar/README.md) · [能力与战力](power-system/README.md) | 查势力成员和能力出处，或选用同人创作与跑团规则。 |

绘卷由 AI 辅助生成，资料整理与代码也使用了 AI 工具。欢迎附上作品名、章节或对话位置来纠错。请勿上传私人聊天记录或整本出版物。

*Unofficial Chinese Touhou Project fan reference. Download and extract the ZIP, then open `constellation/index.html` in a browser. See [credits and licensing](NOTICE.md) before reuse.*
