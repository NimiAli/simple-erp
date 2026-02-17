# 配置文件使用指南

## 📋 概述

`config.json` 是系统的核心配置文件，包含了汇率、国家列表、供应商等所有可配置项。

## 📍 文件位置

配置文件会自动保存在用户数据目录：

**Windows:**
```
C:\Users\你的用户名\AppData\Roaming\simple-erp\config.json
```

**macOS:**
```
~/Library/Application Support/simple-erp/config.json
```

**Linux:**
```
~/.config/simple-erp/config.json
```

💡 **提示**：在"系统配置"页面顶部可以看到完整路径

## 🔧 配置方式

### 方式1：使用系统界面（推荐）

✅ 优点：
- 界面友好，易于操作
- 自动验证配置格式
- 实时保存，立即生效

📝 步骤：
1. 打开应用，点击侧边栏"系统配置"
2. 修改各项配置
3. 点击"💾 保存配置"按钮

### 方式2：直接编辑文件

✅ 适合场景：
- 批量修改国家列表
- 导入自定义配置
- 快速修改多个字段

📝 步骤：
1. 关闭应用（推荐，避免冲突）
2. 使用文本编辑器打开 `config.json`
3. 修改配置（注意JSON格式）
4. 保存文件
5. 打开应用，点击"🔄 重新加载"

⚠️ **注意**：直接编辑时务必保持JSON格式正确！

## 📝 配置文件结构

### 完整示例

```json
{
  "exchange_rate": 6.8,
  "arrival_rate": 0.95,
  "contract_prefix": "OFUN",
  "contract_suffix": "Haven",
  "purchase_prefix": "PO",
  "countries": [
    { "name_cn": "中国", "name_en": "China" },
    { "name_cn": "美国", "name_en": "United States" },
    { "name_cn": "加拿大", "name_en": "Canada" }
  ],
  "default_suppliers": [
    {
      "name": "河南盛大印刷有限责任公司",
      "contact": "张经理",
      "phone": "0371-88888888",
      "category": "工厂",
      "main_products": "名片、宣传单、海报",
      "notes": "主要供应商"
    }
  ],
  "payment_methods": ["PayPal", "TT", "信用卡", "其他"],
  "supplier_categories": ["工厂", "货代", "贸易商", "其他"],
  "customer_levels": ["A", "B", "C"],
  "purchase_status": ["待下单", "已下单", "生产中", "已发货", "已到货"]
}
```

### 字段说明

#### 财务配置
```json
"exchange_rate": 6.8,        // 汇率（USD to CNY）
"arrival_rate": 0.95         // 到账率（0-1之间的小数）
```

#### 编号规则
```json
"contract_prefix": "OFUN",   // 合同号前缀
"contract_suffix": "Haven",  // 合同号后缀
"purchase_prefix": "PO"      // 采购单号前缀
```
生成规则：
- 合同号：`{前缀}{年份}{序号}{后缀}` → `OFUN20260001Haven`
- 采购单号：`{前缀}{年份}{序号}` → `PO20260001`

#### 国家列表
```json
"countries": [
  {
    "name_cn": "中文名",
    "name_en": "English Name"
  }
]
```

#### 默认供应商
```json
"default_suppliers": [
  {
    "name": "供应商名称",
    "contact": "联系人",
    "phone": "电话",
    "category": "类别",
    "main_products": "主营产品",
    "notes": "备注"
  }
]
```

## 🎯 常见配置场景

### 场景1：更换汇率

**方式A - 界面修改：**
1. 系统配置 → 财务配置
2. 修改"汇率"为新值（如 7.0）
3. 保存配置

**方式B - 文件修改：**
```json
"exchange_rate": 7.0
```

### 场景2：批量添加国家

编辑 `config.json`：
```json
"countries": [
  { "name_cn": "中国", "name_en": "China" },
  { "name_cn": "美国", "name_en": "United States" },
  { "name_cn": "加拿大", "name_en": "Canada" },
  { "name_cn": "英国", "name_en": "United Kingdom" },
  { "name_cn": "德国", "name_en": "Germany" },
  { "name_cn": "法国", "name_en": "France" }
]
```

### 场景3：自定义合同号格式

```json
"contract_prefix": "ABC",
"contract_suffix": "CO"
```
生成：`ABC20260001CO`

### 场景4：导入供应商列表

```json
"default_suppliers": [
  {
    "name": "供应商A",
    "contact": "张三",
    "phone": "123456",
    "category": "工厂",
    "main_products": "产品A",
    "notes": ""
  },
  {
    "name": "供应商B",
    "contact": "李四",
    "phone": "789012",
    "category": "货代",
    "main_products": "物流",
    "notes": ""
  }
]
```

然后在系统中点击"导入默认供应商"。

## ⚠️ 注意事项

### JSON格式要求

❌ **错误示例：**
```json
{
  "exchange_rate": 6.8,  // 不能有注释
  "countries": [
    { name: "中国" }      // 键名必须用引号
  ],                      // 最后一项不能有逗号
}
```

✅ **正确示例：**
```json
{
  "exchange_rate": 6.8,
  "countries": [
    { "name": "中国" }
  ]
}
```

### 验证工具

推荐使用在线工具验证JSON格式：
- https://jsonlint.com/
- https://www.json.cn/

### 常见错误

1. **缺少逗号或多余逗号**
   ```json
   { "a": 1 "b": 2 }        // 错误：缺少逗号
   { "a": 1, "b": 2, }      // 错误：多余逗号
   { "a": 1, "b": 2 }       // 正确
   ```

2. **引号错误**
   ```json
   { name: "value" }        // 错误：键名没引号
   { 'name': 'value' }      // 错误：用了单引号
   { "name": "value" }      // 正确：都用双引号
   ```

3. **数据类型错误**
   ```json
   "exchange_rate": "6.8"   // 错误：汇率是数字不是字符串
   "exchange_rate": 6.8     // 正确
   ```

## 🔄 配置同步

### 多台电脑使用

1. **导出配置：**
   - 复制 `config.json` 文件
   - 保存到云盘或U盘

2. **导入配置：**
   - 关闭应用
   - 将 `config.json` 复制到目标电脑的用户数据目录
   - 打开应用

### 配置备份

建议定期备份 `config.json`，特别是：
- 自定义了大量国家
- 添加了很多供应商
- 修改了重要的业务参数

## 🆘 故障排除

### 问题1：配置文件丢失

**现象：** 找不到 `config.json` 文件

**解决：**
1. 启动应用，系统会自动创建默认配置
2. 或者从备份恢复

### 问题2：配置无法保存

**现象：** 修改后点击保存，但重启后恢复原样

**解决：**
1. 检查文件权限
2. 确保应用有写入权限
3. 尝试以管理员身份运行

### 问题3：配置格式错误

**现象：** 提示"配置加载失败"

**解决：**
1. 使用JSON验证工具检查格式
2. 删除 `config.json`，让系统重新创建
3. 从备份恢复

### 问题4：修改不生效

**现象：** 修改配置文件后没有变化

**解决：**
1. 确保已保存文件
2. 点击"重新加载"按钮
3. 或重启应用

## 📞 技术支持

如果遇到配置相关问题：
1. 查看控制台日志（开发模式：`npm run dev`）
2. 检查配置文件格式
3. 尝试恢复默认配置
