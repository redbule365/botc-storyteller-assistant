<template>
  <Modal class="editions" v-if="modals.edition" @close="closeModal">
    <div v-if="introEdition" class="edition-intro">
      <div
        class="intro-cover"
        :style="{
          backgroundImage: `url(${getEditionCoverUrl(introEdition)})`,
        }"
      ></div>
      <h3>{{ introEdition.name }}</h3>
      <div class="intro-meta">
        <span v-if="introEdition.category">{{ introEdition.category }}</span>
        <span>{{ introEdition.playerRange }}</span>
        <span>难度：{{ introEdition.level }}</span>
      </div>
      <p class="intro-desc">{{ introEdition.description }}</p>
      <div class="button-group">
        <div
          v-if="isCurrentEdition(introEdition)"
          class="button current-edition"
          @click="closeModal"
        >
          当前已选剧本
        </div>
        <div
          v-else
          class="button townsfolk"
          @click="selectEdition(introEdition)"
        >
          选择此剧本
        </div>
        <div class="button" @click="introEdition = null">
          <font-awesome-icon icon="undo" /> 返回
        </div>
      </div>
    </div>
    <div v-else-if="!isCustom" class="edition-picker">
      <div class="edition-tabs" role="tablist" aria-label="剧本分类筛选">
        <button
          v-for="tab in editionTabs"
          :key="tab.id"
          type="button"
          role="tab"
          class="edition-tab"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="edition-group edition-group-filtered">
        <ul class="editions editions-featured">
          <li
            v-for="edition in filteredEditions"
            class="edition"
            :class="[
              'edition-' + edition.id,
              { active: isCurrentEdition(edition) },
            ]"
            :key="edition.id"
            @click="selectEdition(edition)"
          >
            <div
              class="edition-cover"
              :style="{
                backgroundImage: `url(${getEditionCoverUrl(edition)})`,
              }"
            ></div>
            <div class="edition-name">{{ edition.name }}</div>
            <div class="edition-meta">{{ edition.playerRange }}</div>
            <div class="edition-meta">难度：{{ edition.level }}</div>
            <button
              type="button"
              class="edition-intro-btn"
              @click.stop="introEdition = edition"
            >
              剧本简介&gt;&gt;
            </button>
          </li>
        </ul>
      </div>
      <div
        class="custom-entry"
        :class="{ active: isCustomActive }"
        @click="isCustom = true"
      >
        <span
          class="custom-icon"
          :style="{
            backgroundImage: `url(${require('../../assets/editions/custom.png')})`,
          }"
        ></span>
        <span>{{ customEntryLabel }}</span>
      </div>
    </div>
    <div class="custom" v-else>
      <h3>加载自定义剧本或角色</h3>
      如需使用自定义剧本，请先在官方
      <a href="https://script.bloodontheclocktower.com/" target="_blank"
        >剧本工具</a
      >中选择角色，然后在此上传生成的“custom-list.json”文件，或提供该 JSON
      文件的在线地址。<br />
      <br />
      如需使用自定义角色，请阅读
      <a
        href="https://github.com/bra1n/townsquare#custom-characters"
        target="_blank"
        >相关文档</a
      >，了解如何编写自定义角色定义文件。
      <b>仅加载来自可信来源的 JSON 文件！</b>
      <h3>一些常用自定义剧本：</h3>
      <ul class="scripts">
        <li
          v-for="(script, index) in scripts"
          :key="index"
          @click="handleURL(script[1])"
        >
          {{ script[0] }}
        </li>
      </ul>
      <input
        type="file"
        ref="upload"
        accept="application/json"
        @change="handleUpload"
      />
      <div class="button-group">
        <div class="button" @click="openUpload">
          <font-awesome-icon icon="file-upload" /> 上传 JSON
        </div>
        <div class="button" @click="promptURL">
          <font-awesome-icon icon="link" /> 输入 URL
        </div>
        <div class="button" @click="readFromClipboard">
          <font-awesome-icon icon="clipboard" /> 使用剪贴板中的 JSON
        </div>
        <div class="button" @click="isCustom = false">
          <font-awesome-icon icon="undo" /> 返回
        </div>
      </div>
    </div>
  </Modal>
</template>

<script>
import {
  getVisibleEditions,
  getVisibleEditionTabs,
  matchesEditionTab,
  subscribeEditionsStorage,
} from "../../editionsStorage";
import { mapActions, mapMutations, mapState } from "vuex";
import Modal from "./Modal";

export default {
  components: {
    Modal,
  },
  data: function () {
    return {
      editions: getVisibleEditions(),
      activeTab: "all",
      editionTabs: getVisibleEditionTabs(),
      unsubscribeEditions: null,
      isCustom: false,
      introEdition: null,
      scripts: [
        [
          "Deadly Penance Day",
          "https://gist.githubusercontent.com/bra1n/0337cc44c6fd2c44f7589256ed5486d2/raw/16be38fa3c01aaf49827303ac80577bdb52c0b25/penanceday.json",
        ],
        [
          "Catfishing 11.1",
          "https://gist.githubusercontent.com/bra1n/8a5ec41a7bbf945f6b7dfc1cef72b569/raw/a312ab93c2f302e0ef83c8b65a4e8e82760fda3a/catfishing.json",
        ],
        [
          "On Thin Ice (Teensyville)",
          "https://gist.githubusercontent.com/bra1n/8dacd9f2abc6f428331ea1213ab153f5/raw/0cacbcaf8ed9bddae0cca25a9ada97e9958d868b/on-thin-ice.json",
        ],
        [
          "Race To The Bottom (Teensyville)",
          "https://gist.githubusercontent.com/bra1n/63e1354cb3dc9d4032bcd0623dc48888/raw/5acb0eedcc0a67a64a99c7e0e6271de0b7b2e1b2/race-to-the-bottom.json",
        ],
        [
          "Frankenstein's Mayor by Ted (Teensyville)",
          "https://gist.githubusercontent.com/bra1n/32c52b422cc01b934a4291eeb81dbcee/raw/5bf770693bbf7aff5e86601c82ca4af3222f4ba6/Frankensteins_Mayor_by_Ted.json",
        ],
        [
          "Vigormortis High School (Teensyville)",
          "https://gist.githubusercontent.com/bra1n/1f65bd4a999524719d5dabe98c3c2d27/raw/22bbec6bf56a51a7459e5ae41ed47e41971c5445/VigormortisHighSchool.json",
        ],
      ],
    };
  },
  created() {
    this.unsubscribeEditions = subscribeEditionsStorage(() => {
      this.reloadEditionsConfig();
    });
  },
  beforeDestroy() {
    if (this.unsubscribeEditions) {
      this.unsubscribeEditions();
      this.unsubscribeEditions = null;
    }
  },
  computed: {
    ...mapState(["modals"]),
    ...mapState({ currentEdition: "edition" }),
    filteredEditions() {
      return this.editions.filter((edition) =>
        matchesEditionTab(edition, this.activeTab),
      );
    },
    isCustomActive() {
      return Boolean(
        this.currentEdition && this.currentEdition.id === "custom",
      );
    },
    customEntryLabel() {
      if (this.isCustomActive && this.currentEdition.name) {
        return `自定义剧本：${this.currentEdition.name}`;
      }
      return "自定义剧本 / 角色";
    },
  },
  methods: {
    reloadEditionsConfig() {
      this.editions = getVisibleEditions();
      this.editionTabs = getVisibleEditionTabs();
      if (!this.editionTabs.some((tab) => tab.id === this.activeTab)) {
        this.activeTab = "all";
      }
    },
    getEditionCoverUrl(edition) {
      if (edition && edition.coverImage) {
        return edition.coverImage;
      }
      if (edition && edition.id) {
        try {
          return require("../../assets/editions/" + edition.id + ".png");
        } catch (e) {
          // fallback below
        }
      }
      return require("../../assets/editions/custom.png");
    },
    isCurrentEdition(edition) {
      return Boolean(
        edition && this.currentEdition && this.currentEdition.id === edition.id,
      );
    },
    closeModal() {
      this.introEdition = null;
      this.isCustom = false;
      this.activeTab = "all";
      this.toggleModal("edition");
    },
    selectEdition(edition) {
      this.introEdition = null;
      this.switchEdition(edition);
    },
    openUpload() {
      this.$refs.upload.click();
    },
    handleUpload() {
      const file = this.$refs.upload.files[0];
      if (file && file.size) {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
          try {
            const roles = JSON.parse(reader.result);
            this.parseRoles(roles);
          } catch (e) {
            alert("读取自定义剧本失败：" + e.message);
          }
          this.$refs.upload.value = "";
        });
        reader.readAsText(file);
      }
    },
    promptURL() {
      const url = prompt("请输入 custom-script.json 文件的 URL");
      if (url) {
        this.handleURL(url);
      }
    },
    async handleURL(url) {
      const res = await fetch(url);
      if (res && res.json) {
        try {
          const script = await res.json();
          this.parseRoles(script);
        } catch (e) {
          alert("加载自定义剧本失败：" + e.message);
        }
      }
    },
    async readFromClipboard() {
      const text = await navigator.clipboard.readText();
      try {
        const roles = JSON.parse(text);
        this.parseRoles(roles);
      } catch (e) {
        alert("读取自定义剧本失败：" + e.message);
      }
    },
    parseRoles(roles) {
      if (!roles || !roles.length) return;
      roles = roles.map((role) =>
        typeof role === "string" ? { id: role } : role,
      );
      const metaIndex = roles.findIndex(({ id }) => id === "_meta");
      let meta = {};
      if (metaIndex > -1) {
        meta = roles.splice(metaIndex, 1).pop();
      }
      this.$store.commit("setCustomRoles", roles);
      this.$store.dispatch(
        "switchEdition",
        Object.assign({}, meta, { id: "custom" }),
      );
      // check for fabled and set those too, if present
      if (roles.some((role) => this.$store.state.fabled.has(role.id || role))) {
        const fabled = [];
        roles.forEach((role) => {
          if (this.$store.state.fabled.has(role.id || role)) {
            fabled.push(this.$store.state.fabled.get(role.id || role));
          }
        });
        this.$store.commit("players/setFabled", { fabled });
      }
      this.isCustom = false;
    },
    ...mapActions(["switchEdition"]),
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
.edition-picker,
.edition-intro {
  font-family:
    "PingFang SC",
    "Hiragino Sans GB",
    "Microsoft YaHei",
    "Noto Sans SC",
    -apple-system,
    BlinkMacSystemFont,
    sans-serif;
}

.edition-picker {
  width: 980px;
  max-width: 100%;
  margin: 0 auto;
  padding: 6px 16px 8px;
}

.edition-tabs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 28px;
  margin: 0 auto 18px;
  border-bottom: 1px solid rgba(247, 215, 136, 0.16);
}

.edition-tab {
  position: relative;
  padding: 6px 4px 10px;
  border: none;
  border-radius: 0;
  background: transparent;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.6px;
  color: #b4b0a6;
  cursor: pointer;
  transition:
    color 180ms ease,
    text-shadow 180ms ease;

  &::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 2px;
    background: linear-gradient(
      90deg,
      rgba(247, 215, 136, 0.25) 0%,
      #f7d788 50%,
      rgba(247, 215, 136, 0.25) 100%
    );
    box-shadow: 0 0 8px rgba(245, 200, 100, 0.5);
    opacity: 0;
    transform: scaleX(0.4);
    transition:
      opacity 200ms ease,
      transform 220ms ease;
  }

  &:hover {
    color: #f3d999;
    text-shadow: 0 0 10px rgba(245, 200, 100, 0.28);
  }

  &.active {
    color: #f7d788;
    font-weight: 600;
    text-shadow: 0 0 12px rgba(245, 200, 100, 0.36);

    &::after {
      opacity: 1;
      transform: scaleX(1);
    }
  }
}

.edition-group {
  margin-bottom: 18px;
}

.edition-group-filtered {
  min-height: 220px;
}

.edition-group-title {
  font-size: 13px;
  font-weight: 600;
  color: #cbb88a;
  letter-spacing: 1.2px;
  margin: 0 0 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(247, 215, 136, 0.16);
  text-align: center;
}

ul.editions {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 20px 18px;
  list-style: none;
  margin: 0 auto;
  padding: 0 4px;
  align-items: start;

  &.editions-featured {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px 14px;

    .edition {
      width: 174px;
    }
  }
}

ul.editions .edition {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 14px 8px 12px;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 220ms ease,
    background 260ms ease,
    box-shadow 260ms ease;

  &:not(.active):hover {
    transform: translateY(-2px);
    background: radial-gradient(
      ellipse 95% 75% at 50% 34%,
      rgba(236, 192, 98, 0.12) 0%,
      rgba(196, 146, 56, 0.04) 56%,
      rgba(20, 16, 10, 0) 100%
    );
    box-shadow: 0 10px 24px -14px rgba(232, 184, 86, 0.22);

    .edition-cover {
      transform: scale(1.03);
      filter: drop-shadow(0 0 10px rgba(246, 206, 114, 0.26));
    }

    .edition-name {
      color: #f3d999;
      text-shadow: 0 0 10px rgba(245, 200, 100, 0.28);
    }

    .edition-meta {
      color: #bfb59b;
    }
  }

  &.active {
    background: radial-gradient(
      ellipse 95% 75% at 50% 34%,
      rgba(236, 192, 98, 0.2) 0%,
      rgba(196, 146, 56, 0.08) 54%,
      rgba(20, 16, 10, 0) 100%
    );
    box-shadow: 0 12px 28px -12px rgba(232, 184, 86, 0.28);

    &:hover {
      transform: translateY(-2px);
    }

    .edition-cover {
      transform: scale(1.06);
      filter: drop-shadow(0 0 14px rgba(246, 206, 114, 0.45));
    }

    .edition-name,
    &:hover .edition-name {
      color: #f7d788;
      text-shadow: 0 0 14px rgba(245, 200, 100, 0.4);
    }

    .edition-meta {
      color: #c8bc9e;
    }
  }
}

.edition-cover {
  width: 100%;
  height: 118px;
  background-position: center center;
  background-size: contain;
  background-repeat: no-repeat;
  margin-bottom: 8px;
  transition:
    transform 240ms ease,
    filter 240ms ease;
}

.edition-name {
  font-size: 16px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.5px;
  color: #ececec;
  margin-bottom: 10px;
  transition:
    color 180ms ease,
    text-shadow 220ms ease;
}

.edition-meta {
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.65;
  letter-spacing: 0.3px;
  color: #9c9c9c;
  transition: color 180ms ease;
}

.edition-intro-btn {
  margin-top: 10px;
  padding: 0;
  border: none;
  background: transparent;
  font-family: inherit;
  color: #dcdcdc;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.3px;
  cursor: pointer;
  transition:
    color 150ms ease,
    text-shadow 180ms ease;
  &:hover {
    color: #f7d788;
    text-shadow: 0 0 10px rgba(245, 200, 100, 0.35);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.custom-entry {
  margin: 22px auto 2px;
  padding: 6px 14px;
  width: fit-content;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  color: #cfcfcf;
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 180ms ease,
    color 180ms ease,
    background 220ms ease,
    box-shadow 220ms ease,
    text-shadow 220ms ease;

  &:hover {
    color: #f7d788;
    border-color: rgba(247, 215, 136, 0.42);
    background: rgba(236, 192, 98, 0.1);
    text-shadow: 0 0 10px rgba(245, 200, 100, 0.3);
    box-shadow: 0 6px 18px -10px rgba(232, 184, 86, 0.28);
  }

  &.active {
    border-color: transparent;
    background: radial-gradient(
      ellipse 95% 130% at 50% 50%,
      rgba(236, 192, 98, 0.22) 0%,
      rgba(196, 146, 56, 0.08) 65%,
      rgba(20, 16, 10, 0) 100%
    );
    box-shadow: 0 8px 22px -10px rgba(232, 184, 86, 0.36);
    color: #f7d788;
    text-shadow: 0 0 12px rgba(245, 200, 100, 0.38);

    .custom-icon {
      filter: drop-shadow(0 0 8px rgba(246, 206, 114, 0.48));
    }

    &:hover {
      color: #fde3a4;
      border-color: transparent;
      background: radial-gradient(
        ellipse 95% 130% at 50% 50%,
        rgba(236, 192, 98, 0.28) 0%,
        rgba(196, 146, 56, 0.12) 65%,
        rgba(20, 16, 10, 0) 100%
      );
    }
  }
}

.custom-icon {
  width: 22px;
  height: 22px;
  background-position: center;
  background-size: contain;
  background-repeat: no-repeat;
  transition: filter 220ms ease;
}

.edition-intro {
  max-width: 560px;
  margin: 6px auto;
  padding: 8px 12px;
  text-align: center;

  .intro-cover {
    width: 240px;
    height: 120px;
    margin: 0 auto 10px;
    background-position: center;
    background-size: contain;
    background-repeat: no-repeat;
  }

  h3 {
    margin: 0 0 6px;
  }

  .intro-meta {
    display: flex;
    justify-content: center;
    gap: 18px;
    color: #aaa;
    font-size: 92%;
    margin-bottom: 14px;
  }

  .intro-desc {
    text-align: left;
    line-height: 1.7;
    color: #e4e4e4;
    white-space: pre-line;
    margin: 0 0 18px;
  }

  .button.current-edition {
    background: linear-gradient(
      180deg,
      rgba(236, 192, 98, 0.24) 0%,
      rgba(176, 130, 48, 0.14) 100%
    );
    border-color: rgba(247, 215, 136, 0.36);
    color: #f7d788;
    text-shadow: 0 0 10px rgba(245, 200, 100, 0.35);
    box-shadow: 0 6px 20px -8px rgba(232, 184, 86, 0.32);

    &:hover {
      color: #fde3a4;
      background: linear-gradient(
        180deg,
        rgba(236, 192, 98, 0.32) 0%,
        rgba(176, 130, 48, 0.18) 100%
      );
    }
  }
}

@media (max-width: 780px) {
  ul.editions,
  ul.editions.editions-featured {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;

    .edition {
      width: auto;
    }
  }
  .edition-cover {
    height: 88px;
  }
}

.custom {
  text-align: center;
  input[type="file"] {
    display: none;
  }
  .scripts {
    list-style-type: disc;
    font-size: 120%;
    cursor: pointer;
    display: block;
    width: 50%;
    text-align: left;
    margin: 10px auto;
    li {
      color: #dcdcdc;
      transition:
        color 150ms ease,
        text-shadow 180ms ease;
      &:hover {
        color: #f7d788;
        text-shadow: 0 0 10px rgba(245, 200, 100, 0.32);
      }
    }
  }
}
</style>
