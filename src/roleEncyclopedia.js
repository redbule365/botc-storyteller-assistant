import editionJSON from "./editions.json";
import rolesJSON from "./roles.json";
import fabledJSON from "./fabled.json";
import { localizeRole } from "./locales";

export const ENCYCLOPEDIA_TABS = Object.freeze([
  { id: "all", label: "全部" },
  { id: "tb", label: "暗流涌动" },
  { id: "bmr", label: "黯月初升" },
  { id: "snv", label: "梦殒春宵" },
  { id: "experimental", label: "实验性角色" },
  { id: "huadeng", label: "华灯初上" },
  { id: "fabled_loric", label: "传奇/奇遇角色" },
]);

// 钟楼百科译名 -> 本地 roleId 别名映射（处理少量译名差异）
const NAME_TO_ROLE_ID_ALIAS = Object.freeze({
  集骨者: "bonecollector",
  地狱藏书员: "hellslibrarian",
});

// 参考 https://clocktower-wiki.gstonegames.com/ 按合集 -> 阵营整理的完整角色名录
const WIKI_COLLECTIONS = Object.freeze([
  {
    id: "tb",
    label: "暗流涌动",
    groups: [
      {
        team: "townsfolk",
        label: "镇民",
        names: [
          "洗衣妇",
          "图书管理员",
          "调查员",
          "厨师",
          "共情者",
          "占卜师",
          "送葬者",
          "僧侣",
          "守鸦人",
          "贞洁者",
          "猎手",
          "士兵",
          "镇长",
        ],
      },
      {
        team: "outsider",
        label: "外来者",
        names: ["管家", "酒鬼", "陌客", "圣徒"],
      },
      {
        team: "minion",
        label: "爪牙",
        names: ["投毒者", "间谍", "红唇女郎", "男爵"],
      },
      {
        team: "demon",
        label: "恶魔",
        names: ["小恶魔"],
      },
      {
        team: "traveler",
        label: "旅行者",
        names: ["官员", "乞丐", "枪手", "窃贼", "替罪羊"],
      },
    ],
  },
  {
    id: "bmr",
    label: "黯月初升",
    groups: [
      {
        team: "townsfolk",
        label: "镇民",
        names: [
          "祖母",
          "水手",
          "侍女",
          "驱魔人",
          "旅店老板",
          "赌徒",
          "造谣者",
          "侍臣",
          "教授",
          "吟游诗人",
          "茶艺师",
          "和平主义者",
          "弄臣",
        ],
      },
      {
        team: "outsider",
        label: "外来者",
        names: ["修补匠", "月之子", "莽夫", "疯子"],
      },
      {
        team: "minion",
        label: "爪牙",
        names: ["教父", "魔鬼代言人", "刺客", "主谋"],
      },
      {
        team: "demon",
        label: "恶魔",
        names: ["僵怖", "普卡", "沙巴洛斯", "珀"],
      },
      {
        team: "traveler",
        label: "旅行者",
        names: ["法官", "女舍监", "巫毒师", "学徒", "主教"],
      },
    ],
  },
  {
    id: "snv",
    label: "梦殒春宵",
    groups: [
      {
        team: "townsfolk",
        label: "镇民",
        names: [
          "钟表匠",
          "筑梦师",
          "舞蛇人",
          "数学家",
          "卖花女孩",
          "城镇公告员",
          "神谕者",
          "博学者",
          "女裁缝",
          "哲学家",
          "艺术家",
          "杂耍艺人",
          "贤者",
        ],
      },
      {
        team: "outsider",
        label: "外来者",
        names: ["畸形秀演员", "心上人", "理发师", "呆瓜"],
      },
      {
        team: "minion",
        label: "爪牙",
        names: ["镜像双子", "女巫", "洗脑师", "麻脸巫婆"],
      },
      {
        team: "demon",
        label: "恶魔",
        names: ["方古", "亡骨魔", "诺-达鲺", "涡流"],
      },
      {
        team: "traveler",
        label: "旅行者",
        names: ["怪咖", "集骨者", "咖啡师", "流莺", "屠夫"],
      },
    ],
  },
  {
    id: "experimental",
    label: "实验性角色",
    groups: [
      {
        team: "townsfolk",
        label: "镇民",
        names: [
          "半兽人",
          "报丧女妖",
          "唱诗男孩",
          "传教士",
          "村夫",
          "工程师",
          "贵族",
          "公主",
          "国王",
          "将军",
          "炼金术士",
          "魔术师",
          "农夫",
          "女祭司",
          "气球驾驶员",
          "骑士",
          "赏金猎人",
          "失忆者",
          "食人族",
          "事务官",
          "守夜人",
          "无神论者",
          "戏法师",
          "小精灵",
          "修行者",
          "巡山人",
          "异教领袖",
          "罂粟种植者",
          "渔夫",
          "杂技演员",
        ],
      },
      {
        team: "outsider",
        label: "外来者",
        names: [
          "告密者",
          "解谜大师",
          "狂热者",
          "落难少女",
          "帽匠",
          "魔像",
          "食人魔",
          "瘟疫医生",
          "异端分子",
          "隐士",
          "政客",
        ],
      },
      {
        team: "minion",
        label: "爪牙",
        names: [
          "哥布林",
          "寡妇",
          "街头风琴手",
          "精神病患者",
          "科学怪人",
          "恐惧之灵",
          "灵言师",
          "提线木偶",
          "亡魂",
          "维齐尔",
          "巫师",
          "限",
          "鹰身女妖",
          "炸弹人",
          "召唤师",
        ],
      },
      {
        team: "demon",
        label: "恶魔",
        names: [
          "奥赫",
          "暴乱",
          "堤丰之首",
          "哈迪寂亚",
          "军团",
          "卡扎力",
          "利维坦",
          "痢蛭",
          "小怪宝",
          "牙噶巴卜",
        ],
      },
      {
        team: "traveler",
        label: "旅行者",
        names: ["黑帮", "笑匠", "侏儒"],
      },
    ],
  },
  {
    id: "huadeng",
    label: "华灯初上",
    groups: [
      {
        team: "townsfolk",
        label: "镇民",
        names: [
          "半仙",
          "变脸师",
          "打更人",
          "店小二",
          "歌伶",
          "和尚",
          "锦衣卫",
          "郎中",
          "钦天监",
          "悟道者",
          "戏子",
          "熊孩子",
          "阴阳师",
          "秉笔",
          "宠妃",
          "道士",
          "方士",
          "狸猫",
          "掮客",
          "提刑官",
          "巡察",
          "引路人",
          "驿使",
          "鸩",
          "知府",
          "戏子（改）",
        ],
      },
      {
        team: "outsider",
        label: "外来者",
        names: ["逆臣", "煞星", "使节", "书生", "酒保", "入殓师"],
      },
      {
        team: "minion",
        label: "爪牙",
        names: [
          "赶尸人",
          "狐媚娘",
          "禁卫军",
          "养蛊人",
          "画皮",
          "蛊雕",
          "孟婆",
          "酿酒师",
          "禁卫军（改）",
        ],
      },
      {
        team: "demon",
        label: "恶魔",
        names: [
          "混沌",
          "穷奇",
          "饕餮",
          "梼杌",
          "暴君",
          "典狱长",
          "姑获鸟",
          "奸佞",
        ],
      },
      {
        team: "traveler",
        label: "旅行者",
        names: ["叫花子"],
      },
    ],
  },
  {
    id: "fabled_loric",
    label: "传奇/奇遇角色",
    groups: [
      {
        team: "fabled",
        label: "传奇角色",
        names: [
          "末日预言者",
          "玩具匠",
          "天使",
          "佛教徒",
          "革命者",
          "地狱藏书员",
          "小提琴手",
          "骗人精",
          "公爵夫人",
          "哨兵",
          "圣洁之魂",
          "灯神",
          "失败的上帝",
          "摆渡人",
          "麒麟",
          "赦令承旨",
        ],
      },
      {
        team: "loric",
        label: "奇遇角色",
        names: [
          "暴风捕手",
          "腹语师",
          "诡诈杰克",
          "教皇",
          "讷神",
          "首席律师",
          "私货商人",
          "印度教教徒",
          "异术士",
          "遗忘之门",
          "园丁",
        ],
      },
    ],
  },
]);

function buildDevelopedRoleLookup(editionsList = editionJSON) {
  const editionRoleIds = new Set();
  (editionsList || []).forEach((edition) => {
    (edition.roles || []).forEach((id) => editionRoleIds.add(id));
  });

  const byId = new Map();
  const byName = new Map();

  rolesJSON.forEach((rawRole) => {
    if (!rawRole || !rawRole.id || byId.has(rawRole.id)) return;
    const isInEdition =
      editionRoleIds.has(rawRole.id) ||
      rawRole.edition === "tb" ||
      rawRole.edition === "bmr" ||
      rawRole.edition === "snv";
    if (!isInEdition) return;

    const localized = localizeRole(rawRole);
    byId.set(localized.id, localized);
    if (localized.name && !byName.has(localized.name)) {
      byName.set(localized.name, localized);
    }
  });

  fabledJSON.forEach((fabledRole) => {
    if (!fabledRole || !fabledRole.id || byId.has(fabledRole.id)) return;
    byId.set(fabledRole.id, fabledRole);
    if (fabledRole.name && !byName.has(fabledRole.name)) {
      byName.set(fabledRole.name, fabledRole);
    }
  });

  return { byId, byName };
}

let cachedDefaultSections = null;

export function getRoleEncyclopediaSections(editionsOverride = null) {
  if (!editionsOverride && cachedDefaultSections) return cachedDefaultSections;

  const { byId, byName } = buildDevelopedRoleLookup(
    editionsOverride || editionJSON,
  );
  const matchedIds = new Set();

  const sections = WIKI_COLLECTIONS.map((collection) => {
    const groups = collection.groups.map((group) => {
      const roles = group.names.map((displayName) => {
        const aliasId = NAME_TO_ROLE_ID_ALIAS[displayName];
        const matchedRole =
          (aliasId && byId.get(aliasId)) || byName.get(displayName) || null;
        if (matchedRole) {
          matchedIds.add(matchedRole.id);
        }
        return {
          key: `${collection.id}-${group.team}-${displayName}`,
          name: matchedRole ? matchedRole.name : displayName,
          wikiName: displayName,
          team: group.team,
          collectionId: collection.id,
          collectionLabel: collection.label,
          isDeveloped: Boolean(matchedRole),
          role: matchedRole,
        };
      });
      return {
        team: group.team,
        label: group.label,
        roles,
      };
    });
    return {
      id: collection.id,
      label: collection.label,
      groups,
    };
  });

  // 兜底：若本地 fabled.json 中有额外已开发传奇角色（如皇城司、古董收藏家），自动收入传奇角色分组
  const extraFabled = fabledJSON.filter((item) => !matchedIds.has(item.id));
  if (extraFabled.length) {
    const fabledCollection = sections.find((s) => s.id === "fabled_loric");
    const fabledGroup =
      fabledCollection &&
      fabledCollection.groups.find((g) => g.team === "fabled");
    if (fabledGroup) {
      extraFabled.forEach((role) => {
        fabledGroup.roles.push({
          key: `fabled_loric-fabled-extra-${role.id}`,
          name: role.name,
          wikiName: role.name,
          team: "fabled",
          collectionId: "fabled_loric",
          collectionLabel: "传奇/奇遇角色",
          isDeveloped: true,
          role,
        });
      });
    }
  }

  if (!editionsOverride) {
    cachedDefaultSections = sections;
  }
  return sections;
}
