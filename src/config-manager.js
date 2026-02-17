const fs = require('fs');
const path = require('path');

class ConfigManager {
  constructor(configPath, defaultConfigPath = null) {
    this.configPath = configPath;
    this.defaultConfigPath = defaultConfigPath;
    this.config = this.loadConfig();
  }

  loadConfig() {
    try {
      // 如果配置文件存在，直接读取
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        const loadedConfig = JSON.parse(data);
        console.log('从配置文件加载:', this.configPath);
        return loadedConfig;
      } 
      // 如果配置文件不存在，尝试从默认配置路径复制
      else if (this.defaultConfigPath && fs.existsSync(this.defaultConfigPath)) {
        console.log('从默认配置复制:', this.defaultConfigPath);
        const defaultData = fs.readFileSync(this.defaultConfigPath, 'utf8');
        fs.writeFileSync(this.configPath, defaultData, 'utf8');
        return JSON.parse(defaultData);
      }
      // 否则使用内置默认配置
      else {
        console.log('使用内置默认配置');
        const defaultConfig = this.getDefaultConfig();
        this.saveConfig(defaultConfig);
        return defaultConfig;
      }
    } catch (error) {
      console.error('加载配置失败:', error);
      return this.getDefaultConfig();
    }
  }

  getDefaultConfig() {
    return {
      exchange_rate: 6.8,
      arrival_rate: 0.95,
      contract_prefix: "OFUN",
      contract_suffix: "Haven",
      purchase_prefix: "PO",
      countries: [
        { "name_cn": "中国", "name_en": "China" },
        { "name_cn": "美国", "name_en": "United States" },
        { "name_cn": "加拿大", "name_en": "Canada" },
        { "name_cn": "澳大利亚", "name_en": "Australia" },
        { "name_cn": "英国", "name_en": "United Kingdom" },
        { "name_cn": "德国", "name_en": "Germany" },
        { "name_cn": "法国", "name_en": "France" },
        { "name_cn": "荷兰", "name_en": "Netherlands" },
        { "name_cn": "西班牙", "name_en": "Spain" },
        { "name_cn": "意大利", "name_en": "Italy" },
        { "name_cn": "日本", "name_en": "Japan" },
        { "name_cn": "韩国", "name_en": "South Korea" },
        { "name_cn": "新加坡", "name_en": "Singapore" },
        { "name_cn": "马来西亚", "name_en": "Malaysia" },
        { "name_cn": "泰国", "name_en": "Thailand" }
      ],
      default_suppliers: [
        {
          "name": "河南盛大印刷有限责任公司",
          "contact": "张经理",
          "phone": "0371-88888888",
          "category": "工厂",
          "main_products": "名片、宣传单、海报",
          "notes": "主要供应商"
        },
        {
          "name": "温州正德印刷科技有限公司",
          "contact": "李经理",
          "phone": "0577-88888888",
          "category": "工厂",
          "main_products": "包装盒、手提袋",
          "notes": ""
        },
        {
          "name": "深圳杰卓印刷有限公司",
          "contact": "王经理",
          "phone": "0755-88888888",
          "category": "工厂",
          "main_products": "精品包装、彩盒",
          "notes": ""
        }
      ],
      payment_methods: ["PayPal", "TT", "信用卡", "Western Union", "其他"],
      supplier_categories: ["工厂", "货代", "贸易商", "其他"],
      customer_levels: ["A", "B", "C"],
      purchase_status: ["待下单", "已下单", "生产中", "已发货", "已到货", "已取消"]
    };
  }

  saveConfig(configToSave = null) {
    try {
      const configData = configToSave || this.config;
      // 确保目录存在
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(this.configPath, JSON.stringify(configData, null, 2), 'utf8');
      console.log('配置已保存到:', this.configPath);
      return true;
    } catch (error) {
      console.error('保存配置失败:', error);
      return false;
    }
  }

  get(key) {
    return this.config[key];
  }

  set(key, value) {
    this.config[key] = value;
    return this.saveConfig();
  }

  getAll() {
    return this.config;
  }

  updateAll(newConfig) {
    this.config = { ...this.config, ...newConfig };
    return this.saveConfig();
  }

  // 添加国家
  addCountry(country) {
    if (!this.config.countries) {
      this.config.countries = [];
    }
    this.config.countries.push(country);
    return this.saveConfig();
  }

  // 删除国家
  removeCountry(index) {
    if (this.config.countries && this.config.countries[index]) {
      this.config.countries.splice(index, 1);
      return this.saveConfig();
    }
    return false;
  }

  // 更新国家
  updateCountry(index, country) {
    if (this.config.countries && this.config.countries[index]) {
      this.config.countries[index] = country;
      return this.saveConfig();
    }
    return false;
  }

  // 重新加载配置
  reload() {
    this.config = this.loadConfig();
    return this.config;
  }
}

module.exports = ConfigManager;
