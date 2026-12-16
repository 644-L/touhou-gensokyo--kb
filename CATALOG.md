# 仓库总目录（Catalog）

> 为兼顾国际项目惯例与中文检索可读性，本仓库采用**「顶层英文模块 + 内部中文结构化命名」**。

| 顶层模块 | 说明 | 主要入口 / 子目录 |
|---|---|---|
| [`characters/`](characters/README.md) | 官方角色结构化百科数据（200 份人物与组合 JSON + 扁平化检索索引与别名映射） | [`characters/索引.json`](characters/索引.json)、[`characters/检索索引.json`](characters/检索索引.json)、[`characters/别名映射.json`](characters/别名映射.json)、`characters/人物/*.json` |
| [`factions/`](factions/README.md) | 幻想乡势力考据与社会体系参考（44 份文档/名录） | [`factions/正式势力名录_v1.0.md`](factions/正式势力名录_v1.0.md)、[`factions/03_东方Project原作势力与社会群体名录调查报告_终审补丁版.md`](factions/03_东方Project原作势力与社会群体名录调查报告_终审补丁版.md)、`factions/势力具体设计/` |
| [`power-system/`](power-system/README.md) | 能力机制、战绩梳理与模型化能力参照（122 份 JSON + 规范文档） | [`power-system/00_项目说明与评价规范.md`](power-system/00_项目说明与评价规范.md)、`02_角色战斗能力/`、`03_特殊能力与机制/`、`04_实战表现与战绩/`、`05_角色对抗关系/`、`06_战力标定与等级参照/`、`schema/` |
| [`calendar/`](calendar/README.md) | 幻想乡四季节庆与日常氛围参考（A01–A48） | [`calendar/幻想乡岁时录.markdown`](calendar/幻想乡岁时录.markdown) |
| [`locations/`](locations/README.md) | 幻想乡核心地理与地点库（55 处主地点，含魔界片区 10 处） | [`locations/locations.json`](locations/locations.json)、[`locations/locations.md`](locations/locations.md) |
| [`incidents/`](incidents/README.md) | 官方异变与大事件编年史（33 项核心事件，含 PC-98 魔界事件） | [`incidents/incidents.json`](incidents/incidents.json)、[`incidents/incidents.md`](incidents/incidents.md) |
| [`glossary/`](glossary/README.md) | 幻想乡基础常识、种族与术语词典（18 词条） | [`glossary/glossary.json`](glossary/glossary.json)、[`glossary/glossary.md`](glossary/glossary.md) |
| [`makai/`](makai/README.md) | 【专题考据 + 扩展】魔界世界观、地理拓扑、新旧作衔接与 C 方案生活扩展 | [`makai/README.md`](makai/README.md)、`makai/01~12`、`makai/extensions/` |
| [`constellation/`](constellation/README.md) | 【离线可视化】幻想乡众生星官图（三套画风、星盘/星云双形态、异变星象、羁绊寻路与行旅联动） | [`constellation/index.html`](constellation/index.html)、[`constellation/constellation.json`](constellation/constellation.json)、[`constellation/build.py`](constellation/build.py) |
| [`workshop/`](workshop/index.html) | 帕秋莉的魔法工坊 · 七曜连锁 | [粒子沙盒](https://644-l.github.io/touhou-gensokyo--kb/workshop/)、[残页之谜](https://644-l.github.io/touhou-gensokyo--kb/workshop/index.html?photo=1)、[玩法手记](docs/character-play/001-patchouli.md) |
| [`world/`](world/index.html) | 掌中世界 · 雾之湖入夜 | [湖岛全景](https://644-l.github.io/touhou-gensokyo--kb/world/)、[正午浮冰](https://644-l.github.io/touhou-gensokyo--kb/world/index.html?visit=ice)、[雨夜钟楼](https://644-l.github.io/touhou-gensokyo--kb/world/index.html?visit=watch) |
| `scripts/` | 仓库自动化校验与索引生成工具 | [`scripts/validate.py`](scripts/validate.py)、[`scripts/build_search_index.py`](scripts/build_search_index.py) |

## 根文件说明

- [`README.md`](README.md)：项目定位、声明与免责边界、使用方式与许可协议。
- [`CONTRIBUTING.md`](CONTRIBUTING.md)：一设考据纠错、新条目补充与 PR 提交规范。
- [来源与使用范围](NOTICE.md) · [人物逐页出处](characters/SOURCES.md) · [原创部分许可](LICENSE)
