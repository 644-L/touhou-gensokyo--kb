# 仓库总目录（Catalog）

> 为兼顾国际项目惯例与中文检索可读性，本仓库采用**「顶层英文模块 + 内部中文结构化命名」**。

| 顶层模块 | 说明 | 主要入口 / 子目录 |
|---|---|---|
| [`characters/`](characters/README.md) | 官方角色结构化百科数据（200 份人物与组合 JSON + 扁平化检索索引与别名映射） | [`characters/索引.json`](characters/索引.json)、[`characters/检索索引.json`](characters/检索索引.json)、[`characters/别名映射.json`](characters/别名映射.json)、[能力出处](characters/能力出处.json)、`characters/人物/*.json` |
| [组织与社会](factions/README.md) | 组织、共同体、家屋与特殊群体 | [名录与出处](factions/名录与出处.md) |
| [岁时考](calendar/README.md) | 按四时查人物活动、自然现象与节庆 | [四季摘记及作品](calendar/README.md) |
| [`locations/`](locations/README.md) | 幻想乡核心地理与地点库（55 处主地点，含魔界片区 10 处） | [`locations/locations.json`](locations/locations.json)、[`locations/locations.md`](locations/locations.md) |
| [`incidents/`](incidents/README.md) | 官方异变与大事件编年史（33 项核心事件，含 PC-98 魔界事件） | [`incidents/incidents.json`](incidents/incidents.json)、[`incidents/incidents.md`](incidents/incidents.md) |
| [`glossary/`](glossary/README.md) | 幻想乡基础常识、种族与术语词典（18 词条） | [`glossary/glossary.json`](glossary/glossary.json)、[`glossary/glossary.md`](glossary/glossary.md) |
| [魔界](makai/README.md) | 旧作、新作及争议设定 | [专题导读](makai/README.md) |
| [`constellation/`](constellation/README.md) | 【离线可视化】幻想乡众生星官图（三套画风、星盘/星云双形态、异变星象、羁绊寻路与行旅联动） | [`constellation/index.html`](constellation/index.html)、[`constellation/constellation.json`](constellation/constellation.json)、[`constellation/build.py`](constellation/build.py) |
| [`workshop/`](workshop/index.html) | 帕秋莉的魔法工坊 · 七曜连锁 | [粒子沙盒](https://644-l.github.io/touhou-gensokyo--kb/workshop/)、[残页之谜](https://644-l.github.io/touhou-gensokyo--kb/workshop/index.html?photo=1)、[玩法手记](docs/character-play/001-patchouli.md) |
| [`world/`](world/index.html) | 掌中世界 · 雾之湖入夜 | [湖岛全景](https://644-l.github.io/touhou-gensokyo--kb/world/)、[正午浮冰](https://644-l.github.io/touhou-gensokyo--kb/world/index.html?visit=ice)、[雨夜钟楼](https://644-l.github.io/touhou-gensokyo--kb/world/index.html?visit=watch) |
| [人物图鉴 · 百鬼绘卷](cards/index.html) | 215 份人物与组合档案 + 165 卷立体绘卷牌（底层数据与立绘见 [`people/`](people/README.md)） | [翻阅图鉴](cards/index.html) |
| [绘卷与行旅](locations/atlas/README.md) | 画面补景与路线均含同人设计 | [画册](locations/atlas/gallery.html) · [行旅](locations/network/index.html) |
| [弹幕万华镜](bloom/index.html) | 交互演出 | [观赏](bloom/index.html) |
| [夜樱漫游](fusheng/README.md) | 浮生独立同人展品 | [试玩](fusheng/index.html) |
| `scripts/` | 仓库自动化校验与索引生成工具 | [`scripts/validate.py`](scripts/validate.py)、[`scripts/build_search_index.py`](scripts/build_search_index.py) |

## 根文件说明

- [`README.md`](README.md)：项目定位、声明与免责边界、使用方式与许可协议。
- [`CONTRIBUTING.md`](CONTRIBUTING.md)：一设考据纠错、新条目补充与 PR 提交规范。
- [来源与使用范围](NOTICE.md) · [人物逐页出处](characters/SOURCES.md) · [原创部分许可](LICENSE)
