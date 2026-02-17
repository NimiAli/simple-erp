const { createApp } = Vue;

// 生成发票时可用占位符及含义（与 main.js 中 buildOrderContext / buildPurchaseContext 一致）
const ORDER_PLACEHOLDERS = [
  { key: 'TYPE', desc: '类型，固定为 ORDER' },
  { key: 'CONTRACT_NO', desc: '合同号' },
  { key: 'COMPANY_NAME', desc: '公司名称' },
  { key: 'CUSTOMER_NAME', desc: '客户名称' },
  { key: 'CUSTOMER_NO', desc: '客户编号' },
  { key: 'COUNTRY', desc: '国家' },
  { key: 'CITY', desc: '城市' },
  { key: 'RECIPIENT', desc: '收件人/联系人' },
  { key: 'ADDRESS', desc: '地址' },
  { key: 'ZIPCODE', desc: '邮编' },
  { key: 'PHONE', desc: '电话' },
  { key: 'SALES_AMOUNT', desc: '外销金额(USD)' },
  { key: 'DEPOSIT_DATE', desc: '定金到账日期' },
  { key: 'BALANCE_DATE', desc: '尾款到账日期' },
  { key: 'PAYMENT_METHOD', desc: '收款方式' },
  { key: 'TOTAL_PURCHASE_AMOUNT', desc: '采购总成本(CNY)' },
  { key: 'EXCHANGE_RATE', desc: '汇率' },
  { key: 'ARRIVAL_RATE', desc: '到账率' }
];
const PURCHASE_PLACEHOLDERS = [
  { key: 'PURCHASE_NO', desc: '采购单号' },
  { key: 'CONTRACT_NO', desc: '合同号' },
  { key: 'SUPPLIER', desc: '供应商' },
  { key: 'PRODUCT_NAME', desc: '产品名称' },
  { key: 'SPECIFICATION', desc: '规格' },
  { key: 'QUANTITY', desc: '数量' },
  { key: 'UNIT_PRICE', desc: '单价' },
  { key: 'AMOUNT', desc: '金额' },
  { key: 'PURCHASE_DATE', desc: '采购日期' },
  { key: 'ARRIVAL_DATE', desc: '到货日期' },
  { key: 'STATUS', desc: '状态' },
  { key: 'NOTES', desc: '备注' }
];

createApp({
  data() {
    return {
      currentView: 'dashboard',
      customers: [],
      orders: [],
      purchases: [],
      suppliers: [],
      config: {
        exchange_rate: 6.8,
        arrival_rate: 0.95,
        contract_prefix: 'OFUN',
        contract_suffix: 'Haven',
        purchase_prefix: 'PO',
        countries: []
      },
      configPath: '',
      backupsDir: '',
      backupList: [],
      backupLoading: false,
      backupResult: null,
      restoreLoading: false,

      // 搜索关键词
      customerSearch: '',
      orderSearch: '',
      purchaseSearch: '',
      supplierSearch: '',
      
      // 订单筛选 - 默认当前月
      orderStartDate: '',
      orderEndDate: '',
      orderMonth: (() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      })(),
      
      // 采购筛选 - 默认当前月
      purchaseStartDate: '',
      purchaseEndDate: '',
      purchaseMonth: (() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      })(),
      purchaseSupplier: '',
      
      // 模态框状态
      showCustomerModal: false,
      showOrderModal: false,
      showPurchaseModal: false,
      showSupplierModal: false,
      showPurchasesListModal: false,
      showCountryModal: false,
      showTemplateModal: false,
      templateList: [],
      templateContext: null,
      selectedTemplateFile: '',
      
      // 表单数据
      customerForm: {},
      orderForm: {},
      purchaseForm: {},
      supplierForm: {},
      countryForm: {},
      
      // 客户智能识别
      customerParseText: '',
      
      // 辅助数据
      selectedCustomer: '',
      selectedContractNo: '',
      contractPurchases: [],
      // 订单风琴式展开状态
      expandedOrders: {},
      allExpanded: false,
      // 国家下拉：可输入筛选
      countryFilterQuery: '',
      countryDropdownOpen: false,
      countryDropdownCloseTimer: null,
      // 产品名称下拉：可输入筛选
      productNameFilterQuery: '',
      productNameDropdownOpen: false,
      productNameDropdownCloseTimer: null
    };
  },
  
  computed: {
    filteredCountryOptions() {
      const list = this.config.countries || [];
      const q = (this.countryFilterQuery || '').trim().toLowerCase();
      if (!q) return list;
      return list.filter(c =>
        (c.name_cn && c.name_cn.toLowerCase().includes(q)) ||
        (c.name_en && c.name_en.toLowerCase().includes(q))
      );
    },
    
    // 当前选中供应商的产品列表（从主营产品中提取，按顿号分割）
    currentSupplierProducts() {
      if (!this.purchaseForm.supplier) return [];
      const supplier = this.suppliers.find(s => s.name === this.purchaseForm.supplier);
      if (!supplier || !supplier.main_products) return [];
      
      // 按顿号、逗号或分号分割
      return supplier.main_products
        .split(/[、,，;；]/)
        .map(p => p.trim())
        .filter(p => p.length > 0);
    },
    
    // 筛选后的产品名称选项
    filteredProductNameOptions() {
      const list = this.currentSupplierProducts;
      const q = (this.productNameFilterQuery || '').trim().toLowerCase();
      if (!q) return list;
      return list.filter(p => p.toLowerCase().includes(q));
    },
    
    /** 当前生成发票类型对应的占位符列表（用于弹窗展示） */
    placeholderHelpList() {
      const type = this.templateContext && this.templateContext.type;
      if (type === 'order') return ORDER_PLACEHOLDERS;
      if (type === 'purchase') return PURCHASE_PLACEHOLDERS;
      return [];
    },
    placeholderHelpTitle() {
      const type = this.templateContext && this.templateContext.type;
      if (type === 'order') return '订单类模板可用占位符';
      if (type === 'purchase') return '采购类模板可用占位符';
      return '可用占位符';
    },
    filteredCustomers() {
      if (!this.customerSearch) return this.customers;
      const search = this.customerSearch.toLowerCase();
      return this.customers.filter(c => 
        c.name.toLowerCase().includes(search) ||
        c.customer_no.toLowerCase().includes(search) ||
        (c.country && c.country.toLowerCase().includes(search))
      );
    },
    
    filteredOrders() {
      let list = this.orders;
      
      // 关键词搜索（合同号、客户名称）
      if (this.orderSearch) {
        const search = this.orderSearch.toLowerCase();
        list = list.filter(o => 
          (o.contract_no || '').toLowerCase().includes(search) ||
          (o.customer_name || '').toLowerCase().includes(search)
        );
      }
      
      const parseDate = (d) => d ? new Date(d) : null;
      
      // 如果选择了按月份筛选，则优先按月份过滤
      if (this.orderMonth) {
        const [yearStr, monthStr] = this.orderMonth.split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthStr, 10); // 1-12
        
        if (!isNaN(year) && !isNaN(month)) {
          list = list.filter(o => {
            const d = parseDate(o.deposit_date);
            return d && d.getFullYear() === year && (d.getMonth() + 1) === month;
          });
        }
      } else {
        // 否则按开始/结束日期区间筛选（定金到账日期）
        if (this.orderStartDate) {
          const start = new Date(this.orderStartDate);
          list = list.filter(o => {
            const d = parseDate(o.deposit_date);
            return d && d >= start;
          });
        }
        
        if (this.orderEndDate) {
          const end = new Date(this.orderEndDate);
          // 为了包含结束当天，把时间设为当天 23:59:59
          end.setHours(23, 59, 59, 999);
          list = list.filter(o => {
            const d = parseDate(o.deposit_date);
            return d && d <= end;
          });
        }
      }
      
      return list;
    },
    
    filteredPurchases() {
      let list = this.purchases;
      
      // 关键词搜索（采购单号、合同号、产品名称）
      if (this.purchaseSearch) {
        const search = this.purchaseSearch.toLowerCase();
        list = list.filter(p => 
          (p.purchase_no || '').toLowerCase().includes(search) ||
          (p.contract_no || '').toLowerCase().includes(search) ||
          (p.product_name || '').toLowerCase().includes(search)
        );
      }
      
      // 供应商筛选（模糊匹配）
      if (this.purchaseSupplier) {
        const supplierSearch = this.purchaseSupplier.toLowerCase();
        list = list.filter(p => 
          (p.supplier || '').toLowerCase().includes(supplierSearch)
        );
      }
      
      // 按采购日期筛选
      const parseDate = (d) => d ? new Date(d) : null;
      
      // 如果选择了按月份筛选，则优先按月份过滤
      if (this.purchaseMonth) {
        const [yearStr, monthStr] = this.purchaseMonth.split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthStr, 10); // 1-12
        
        if (!isNaN(year) && !isNaN(month)) {
          list = list.filter(p => {
            const d = parseDate(p.purchase_date);
            return d && d.getFullYear() === year && (d.getMonth() + 1) === month;
          });
        }
      } else {
        // 否则按开始/结束日期时间段筛选
        if (this.purchaseStartDate) {
          const start = new Date(this.purchaseStartDate);
          list = list.filter(p => {
            const d = parseDate(p.purchase_date);
            return d && d >= start;
          });
        }
        
        if (this.purchaseEndDate) {
          const end = new Date(this.purchaseEndDate);
          // 包含结束当天
          end.setHours(23, 59, 59, 999);
          list = list.filter(p => {
            const d = parseDate(p.purchase_date);
            return d && d <= end;
          });
        }
      }
      
      return list;
    },
    
    filteredSuppliers() {
      if (!this.supplierSearch) return this.suppliers;
      const search = this.supplierSearch.toLowerCase();
      return this.suppliers.filter(s => 
        s.name.toLowerCase().includes(search) ||
        (s.category && s.category.toLowerCase().includes(search))
      );
    },
    
    // 订单筛选后的统计
    filteredOrdersStats() {
      const orders = this.filteredOrders;
      const totalSales = orders.reduce((sum, o) => sum + (parseFloat(o.sales_amount) || 0), 0);
      const totalCost = orders.reduce((sum, o) => sum + (parseFloat(o.total_cost) || 0), 0);
      const totalProfit = orders.reduce((sum, o) => sum + (parseFloat(o.profit) || 0), 0);
      
      return {
        count: orders.length,
        totalSales: totalSales.toFixed(2),
        totalCost: totalCost.toFixed(2),
        totalProfit: totalProfit.toFixed(2)
      };
    },
    
    // 采购筛选后的统计
    filteredPurchasesStats() {
      const purchases = this.filteredPurchases;
      const totalAmount = purchases.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
      const totalQuantity = purchases.reduce((sum, p) => sum + (parseFloat(p.quantity) || 0), 0);
      
      return {
        count: purchases.length,
        totalAmount: totalAmount.toFixed(2),
        totalQuantity: totalQuantity.toFixed(0)
      };
    },
    
    // 本月统计
    monthlyStats() {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;
      
      const monthlyOrders = this.orders.filter(o => {
        if (!o.deposit_date) return false;
        const d = new Date(o.deposit_date);
        return d.getFullYear() === year && (d.getMonth() + 1) === month;
      });
      
      const sales = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.sales_amount) || 0), 0);
      const profit = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.profit) || 0), 0);
      
      return {
        sales: sales.toFixed(2),
        profit: profit.toFixed(2),
        orders: monthlyOrders.length
      };
    },
    
    // 客户销售排行
    topCustomers() {
      const customerStats = {};
      
      this.orders.forEach(order => {
        const key = order.customer_no || order.customer_name;
        if (!customerStats[key]) {
          customerStats[key] = {
            customer_no: order.customer_no,
            customer_name: order.customer_name,
            country: order.country,
            order_count: 0,
            total_sales: 0,
            total_profit: 0
          };
        }
        
        customerStats[key].order_count++;
        customerStats[key].total_sales += parseFloat(order.sales_amount) || 0;
        customerStats[key].total_profit += parseFloat(order.profit) || 0;
      });
      
      return Object.values(customerStats)
        .sort((a, b) => b.total_sales - a.total_sales)
        .slice(0, 10)
        .map(item => ({
          ...item,
          total_sales: item.total_sales.toFixed(2),
          total_profit: item.total_profit.toFixed(2)
        }));
    },
    
    // 月度销售趋势（最近6个月）
    monthlySalesTrend() {
      const now = new Date();
      const trends = [];
      
      for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;
        const monthStr = `${year}-${String(month).padStart(2, '0')}`;
        
        const monthlyOrders = this.orders.filter(o => {
          if (!o.deposit_date) return false;
          const d = new Date(o.deposit_date);
          return d.getFullYear() === year && (d.getMonth() + 1) === month;
        });
        
        const sales = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.sales_amount) || 0), 0);
        const profit = monthlyOrders.reduce((sum, o) => sum + (parseFloat(o.profit) || 0), 0);
        
        trends.push({
          month: monthStr,
          order_count: monthlyOrders.length,
          total_sales: sales.toFixed(2),
          total_profit: profit.toFixed(2)
        });
      }
      
      return trends;
    },
    
    recentOrders() {
      return this.orders.slice(0, 10);
    },
    
    totalSales() {
      const total = this.orders.reduce((sum, o) => sum + (parseFloat(o.sales_amount) || 0), 0);
      return (total * 6.8 * 0.95).toFixed(2);
    },
    
    totalProfit() {
      const profit = this.orders.reduce((sum, o) => sum + (parseFloat(o.profit) || 0), 0);
      return profit.toFixed(2);
    },
    
    contractTotalCost() {
      const total = this.contractPurchases.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
      return total.toFixed(2);
    }
  },
  
  watch: {
    // 监听供应商变化，自动选择第一个产品
    'purchaseForm.supplier'(newSupplier, oldSupplier) {
      // 只在新增采购且供应商改变时自动选择第一个产品
      if (newSupplier && newSupplier !== oldSupplier && !this.purchaseForm.id) {
        const products = this.currentSupplierProducts;
        if (products.length > 0) {
          this.purchaseForm.product_name = products[0];
        }
      }
    }
  },
  
  mounted() {
    this.loadConfig();
    this.loadAllData();
    this.loadBackupInfo();
    this.setupKeyboardShortcuts();
  },
  
  methods: {
    async loadAllData() {
      await this.loadCustomers();
      await this.loadOrders();
      await this.loadPurchases();
      await this.loadSuppliers();
    },
    
    // ===== 客户管理 =====
    async loadCustomers() {
      this.customers = await window.electronAPI.getCustomers();
    },
    
    openCustomerModal(customer = {}) {
      this.customerForm = { 
        level: 'C',
        ...customer 
      };
      this.customerParseText = '';
      this.countryFilterQuery = '';
      this.countryDropdownOpen = false;
      this.showCustomerModal = true;
    },
    
    // 智能识别客户信息
    parseCustomerInfo() {
      const text = this.customerParseText.trim();
      if (!text) {
        this.showToast('请先粘贴客户信息', 'error');
        return;
      }
      
      // 按行分割，支持多行批量识别（只取第一行）
      const lines = text.split('\n').filter(line => line.trim());
      const firstLine = lines[0];
      
      let extracted = {};
      let foundCount = 0;
      
      // 尝试识别逗号分隔格式：姓名, 电话, 地址, 城市, 州/省, 邮编, 国家
      const commaParts = firstLine.split(',').map(p => p.trim());
      
      if (commaParts.length >= 3) {
        // 查找并提取电话号码（可能在第一部分或任意位置）
        let phoneFound = false;
        for (let i = 0; i < commaParts.length; i++) {
          const phoneMatch = commaParts[i].match(/\+?\d[\d\s\-()]{8,}/);
          if (phoneMatch) {
            extracted.phone = phoneMatch[0].trim();
            foundCount++;
            // 从该部分移除电话号码
            commaParts[i] = commaParts[i].replace(phoneMatch[0], '').trim();
            phoneFound = true;
            break;
          }
        }
        
        // 第一部分：姓名/联系人（已移除电话号码）
        if (commaParts[0] && commaParts[0].length > 0) {
          // 联系人和公司名称都使用同一个值
          extracted.contact = commaParts[0];
          extracted.name = commaParts[0];
          foundCount++;
        }
        
        // 查找邮编（5-6位数字，可能带连字符，或加拿大格式如 C0A 1L0）
        let zipcodeIndex = -1;
        for (let i = 1; i < commaParts.length; i++) {  // 从第二部分开始查找
          if (/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/.test(commaParts[i]) || /^\d{5,6}(?:-\d{4})?$/.test(commaParts[i])) {
            extracted.zipcode = commaParts[i];
            zipcodeIndex = i;
            foundCount++;
            break;
          }
        }
        
        // 邮编前面第二个是城市（邮编前一个是州/省，再前一个才是城市）
        if (zipcodeIndex > 2) {  // 确保有足够的部分
          const cityPart = commaParts[zipcodeIndex - 2];
          if (cityPart && cityPart.length > 0) {
            extracted.city = cityPart;
            foundCount++;
          }
        }
        
        // 最后一部分通常是国家
        const lastPart = commaParts[commaParts.length - 1];
        if (lastPart && lastPart.length > 2) {
          extracted.country = lastPart;
          foundCount++;
        }
        
        // 将第二部分开始的所有部分组合成完整地址（排除空的第一部分）
        const addressParts = [];
        for (let i = 1; i < commaParts.length; i++) {
          if (commaParts[i] && commaParts[i].length > 0) {
            addressParts.push(commaParts[i]);
          }
        }
        
        if (addressParts.length > 0) {
          extracted.address = addressParts.join(', ');
          foundCount++;
        }
      } else {
        // 使用原有的模式匹配方式
        const patterns = {
          name: [
            /(?:公司|企业|名称|company|name)[：:]\s*(.+?)(?:\n|$)/i,
            /^(.+?(?:Co\.|Ltd|Inc|Corp|Company|Trading|International|Group).*)$/im
          ],
          contact: [
            /(?:联系人|收件人|姓名|contact|recipient|name)[：:]\s*(.+?)(?:\n|$)/i,
            /(?:attn|attention)[：:]\s*(.+?)(?:\n|$)/i
          ],
          phone: [
            /(?:电话|手机|tel|phone|mobile)[：:]\s*(.+?)(?:\n|$)/i,
            /\+?\d[\d\s\-()]{8,}/
          ],
          email: [
            /(?:邮箱|email|e-mail)[：:]\s*(.+?)(?:\n|$)/i,
            /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/
          ],
          address: [
            /(?:地址|address)[：:]\s*(.+?)(?:\n|$)/i,
            /\d+\s+[A-Za-z\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr)/i
          ],
          city: [
            /(?:城市|city)[：:]\s*(.+?)(?:\n|$)/i
          ],
          zipcode: [
            /(?:邮编|邮政编码|zip|postal\s*code)[：:]\s*(.+?)(?:\n|$)/i,
            /\b\d{5,6}(?:-\d{4})?\b/
          ],
          country: [
            /(?:国家|country)[：:]\s*(.+?)(?:\n|$)/i
          ]
        };
        
        for (const [field, regexList] of Object.entries(patterns)) {
          for (const regex of regexList) {
            const match = text.match(regex);
            if (match) {
              let value = match[1] || match[0];
              value = value.trim();
              
              if (field === 'phone') {
                value = value.replace(/[^\d+\-\s()]/g, '');
              }
              
              if (value && !extracted[field]) {
                extracted[field] = value;
                foundCount++;
                break;
              }
            }
          }
        }
      }
      
      // 如果识别到国家，尝试匹配国家列表
      if (extracted.country) {
        const countryText = extracted.country.toLowerCase();
        const matchedCountry = (this.config.countries || []).find(c => 
          c.name_cn.toLowerCase().includes(countryText) ||
          c.name_en.toLowerCase().includes(countryText) ||
          countryText.includes(c.name_cn.toLowerCase()) ||
          countryText.includes(c.name_en.toLowerCase())
        );
        if (matchedCountry) {
          extracted.country = matchedCountry.name_en;
        }
      }
      
      // 填充到表单
      if (foundCount > 0) {
        Object.assign(this.customerForm, extracted);
        this.showToast(`成功识别 ${foundCount} 个字段`, 'success');
      } else {
        this.showToast('未能识别到有效信息，请检查格式', 'error');
      }
    },
    
    async saveCustomer() {
      if (!this.customerForm.name) {
        this.showToast('请输入公司名称', 'error');
        return;
      }
      
      // 转换为纯对象，避免响应式代理导致的克隆错误
      const customerData = {
        id: this.customerForm.id,
        name: this.customerForm.name,
        country: this.customerForm.country,
        contact: this.customerForm.contact,
        phone: this.customerForm.phone,
        email: this.customerForm.email,
        address: this.customerForm.address,
        city: this.customerForm.city,
        zipcode: this.customerForm.zipcode,
        level: this.customerForm.level,
        notes: this.customerForm.notes
      };
      
      if (customerData.id) {
        await window.electronAPI.updateCustomer(customerData);
        this.showToast('客户信息已更新', 'success');
      } else {
        await window.electronAPI.addCustomer(customerData);
        this.showToast('客户添加成功', 'success');
      }
      
      this.showCustomerModal = false;
      await this.loadCustomers();
    },
    
    getCountryDisplay(nameEn) {
      if (!nameEn) return '';
      const c = (this.config.countries || []).find(x => x.name_en === nameEn);
      return c ? `${c.name_cn} ${c.name_en}` : nameEn;
    },
    onCountryInput(e) {
      this.countryFilterQuery = e.target.value;
      this.countryDropdownOpen = true;
    },
    openCountryDropdown() {
      this.countryDropdownOpen = true;
      this.countryFilterQuery = '';
    },
    scheduleCloseCountryDropdown() {
      if (this.countryDropdownCloseTimer) clearTimeout(this.countryDropdownCloseTimer);
      this.countryDropdownCloseTimer = setTimeout(() => {
        this.countryDropdownOpen = false;
        this.countryDropdownCloseTimer = null;
      }, 200);
    },
    selectCountry(country) {
      this.customerForm.country = country.name_en;
      this.countryFilterQuery = '';
      this.countryDropdownOpen = false;
      if (this.countryDropdownCloseTimer) {
        clearTimeout(this.countryDropdownCloseTimer);
        this.countryDropdownCloseTimer = null;
      }
    },
    
    // 产品名称下拉框相关方法
    onProductNameInput(e) {
      this.productNameFilterQuery = e.target.value;
      this.productNameDropdownOpen = true;
    },
    openProductNameDropdown() {
      this.productNameDropdownOpen = true;
      this.productNameFilterQuery = '';
    },
    scheduleCloseProductNameDropdown() {
      if (this.productNameDropdownCloseTimer) clearTimeout(this.productNameDropdownCloseTimer);
      this.productNameDropdownCloseTimer = setTimeout(() => {
        this.productNameDropdownOpen = false;
        this.productNameDropdownCloseTimer = null;
      }, 200);
    },
    selectProductName(productName) {
      this.purchaseForm.product_name = productName;
      this.productNameFilterQuery = '';
      this.productNameDropdownOpen = false;
      if (this.productNameDropdownCloseTimer) {
        clearTimeout(this.productNameDropdownCloseTimer);
        this.productNameDropdownCloseTimer = null;
      }
    },
    
    /** 占位符示例文案，避免在模板中写 }} 导致 Vue 编译错误 */
    placeholderExample() {
      return '{{占位符名}}';
    },
    formatPlaceholder(key) {
      return '{{' + key + '}}';
    },
    async deleteCustomer(id) {
      if (confirm('确定要删除这个客户吗？')) {
        await window.electronAPI.deleteCustomer(id);
        await this.loadCustomers();
      }
    },
    
    async openCustomerFolder(customer) {
      // 转换为纯对象
      const customerData = {
        customer_no: customer.customer_no,
        name: customer.name,
        country: customer.country
      };
      await window.electronAPI.openCustomerFolder(customerData);
    },
    
    // 为客户新增订单
    createOrderForCustomer(customer) {
      // 切换到订单页面
      this.currentView = 'orders';
      
      // 延迟一下确保视图切换完成
      this.$nextTick(() => {
        // 打开订单模态框并预填客户信息
        const defaultPayment = (this.config.payment_methods && this.config.payment_methods[0]) || 'PayPal';
        this.orderForm = {
          customer_name: customer.name,
          customer_no: customer.customer_no,
          country: customer.country,
          payment_method: defaultPayment,
          deposit_date: new Date().toISOString().split('T')[0]
        };
        this.selectedCustomer = '';
        this.showOrderModal = true;
        
        // 显示提示
        this.showToast(`已为客户 ${customer.name} 创建新订单`, 'success');
      });
    },
    
    // ===== 订单管理 =====
    async loadOrders() {
      this.orders = await window.electronAPI.getOrders();
    },
    
    openOrderModal(order = {}) {
      const defaultPayment = (this.config.payment_methods && this.config.payment_methods[0]) || 'PayPal';
      this.orderForm = {
        payment_method: defaultPayment,
        deposit_date: new Date().toISOString().split('T')[0],
        ...order
      };
      this.selectedCustomer = '';
      this.showOrderModal = true;
    },
    
    selectCustomer() {
      const customer = this.customers.find(c => c.id == this.selectedCustomer);
      if (customer) {
        this.orderForm.customer_name = customer.name;
        this.orderForm.customer_no = customer.customer_no;
        this.orderForm.country = customer.country;
      }
    },
    
    async saveOrder() {
      if (!this.orderForm.customer_name || !this.orderForm.sales_amount) {
        this.showToast('请填写必填项', 'error');
        return;
      }
      
      // 转换为纯对象
      const orderData = {
        id: this.orderForm.id,
        customer_name: this.orderForm.customer_name,
        customer_no: this.orderForm.customer_no,
        country: this.orderForm.country,
        sales_amount: this.orderForm.sales_amount,
        deposit_date: this.orderForm.deposit_date,
        balance_date: this.orderForm.balance_date,
        payment_method: this.orderForm.payment_method,
        notes: this.orderForm.notes
      };
      
      if (orderData.id) {
        await window.electronAPI.updateOrder(orderData);
        this.showToast('订单信息已更新', 'success');
      } else {
        await window.electronAPI.addOrder(orderData);
        this.showToast('订单添加成功', 'success');
      }
      
      this.showOrderModal = false;
      await this.loadOrders();
    },
    
    async deleteOrder(id) {
      if (confirm('确定要删除这个订单吗？相关的采购记录也会被删除。')) {
        await window.electronAPI.deleteOrder(id);
        await this.loadOrders();
        await this.loadPurchases();
      }
    },
    
    async openOrderFolderBtn(order) {
      // 查找对应的客户
      const customer = this.customers.find(c => c.customer_no === order.customer_no);
      if (customer) {
        // 转换为纯对象
        const orderData = {
          contract_no: order.contract_no,
          deposit_date: order.deposit_date
        };
        const customerData = {
          customer_no: customer.customer_no,
          name: customer.name,
          country: customer.country
        };
        await window.electronAPI.openOrderFolder({ 
          order: orderData, 
          customer: customerData 
        });
      } else {
        alert('未找到对应的客户信息');
      }
    },
    
    // 打开采购记录对应的订单文件夹
    async openPurchaseFolderBtn(purchase) {
      // 根据合同号查找订单
      const order = this.orders.find(o => o.contract_no === purchase.contract_no);
      if (order) {
        // 查找对应的客户
        const customer = this.customers.find(c => c.customer_no === order.customer_no);
        if (customer) {
          // 转换为纯对象
          const orderData = {
            contract_no: order.contract_no,
            deposit_date: order.deposit_date
          };
          const customerData = {
            customer_no: customer.customer_no,
            name: customer.name,
            country: customer.country
          };
          await window.electronAPI.openOrderFolder({ 
            order: orderData, 
            customer: customerData 
          });
        } else {
          this.showToast('未找到对应的客户信息', 'error');
        }
      } else {
        this.showToast('未找到对应的订单信息', 'error');
      }
    },
    
    // ===== 文档生成（统一：弹出 templates 下模板选择后导出）=====
    async openGenerateInvoice(context) {
      this.templateContext = context;
      this.selectedTemplateFile = '';
      this.templateList = await window.electronAPI.getTemplateList();
      if (!this.templateList || this.templateList.length === 0) {
        alert('templates 文件夹下没有 .xlsx 模板文件');
        return;
      }
      this.showTemplateModal = true;
    },
    
    closeTemplateModal() {
      this.showTemplateModal = false;
      this.templateContext = null;
      this.templateList = [];
      this.selectedTemplateFile = '';
    },
    
    async selectTemplateAndExport() {
      if (!this.selectedTemplateFile || !this.templateContext) {
        this.showToast('请先选择一个模板', 'error');
        return;
      }
      const ctx = this.templateContext;
      const data = ctx.type === 'order'
        ? {
            id: ctx.order.id,
            contract_no: ctx.order.contract_no,
            customer_name: ctx.order.customer_name,
            customer_no: ctx.order.customer_no,
            country: ctx.order.country,
            sales_amount: ctx.order.sales_amount,
            deposit_date: ctx.order.deposit_date,
            balance_date: ctx.order.balance_date,
            payment_method: ctx.order.payment_method,
            notes: ctx.order.notes
          }
        : {
            id: ctx.purchase.id,
            purchase_no: ctx.purchase.purchase_no,
            contract_no: ctx.purchase.contract_no,
            supplier: ctx.purchase.supplier,
            product_name: ctx.purchase.product_name,
            specification: ctx.purchase.specification,
            quantity: ctx.purchase.quantity,
            unit_price: ctx.purchase.unit_price,
            amount: ctx.purchase.amount,
            purchase_date: ctx.purchase.purchase_date,
            arrival_date: ctx.purchase.arrival_date,
            status: ctx.purchase.status,
            notes: ctx.purchase.notes
          };
      const result = await window.electronAPI.generateFromTemplate({
        templateFile: this.selectedTemplateFile,
        contextType: ctx.type,
        data
      });
      this.closeTemplateModal();
      if (result && result.success) {
        this.showToast(`已导出：${result.path}`, 'success');
      } else {
        this.showToast(`导出失败：${result && result.error ? result.error : '未知错误'}`, 'error');
      }
    },
    
    // ===== 采购记录管理 =====
    async loadPurchases() {
      this.purchases = await window.electronAPI.getPurchases();
    },
    
    openPurchaseModal(contractNo = null, purchase = {}) {
      this.purchaseForm = {
        contract_no: contractNo || '',
        status: '待下单',
        purchase_date: new Date().toISOString().split('T')[0],
        quantity: 1, // 默认数量为1
        ...purchase
      };
      this.productNameFilterQuery = '';
      this.productNameDropdownOpen = false;
      this.showPurchaseModal = true;
      this.showPurchasesListModal = false;
    },
    
    calculateAmount() {
      const quantity = parseFloat(this.purchaseForm.quantity) || 0;
      const unitPrice = parseFloat(this.purchaseForm.unit_price) || 0;
      this.purchaseForm.amount = (quantity * unitPrice).toFixed(2);
    },
    
    async savePurchase() {
      if (!this.purchaseForm.contract_no || !this.purchaseForm.supplier || 
          !this.purchaseForm.product_name || !this.purchaseForm.quantity || 
          !this.purchaseForm.unit_price) {
        this.showToast('请填写必填项', 'error');
        return;
      }
      
      // 转换为纯对象
      const purchaseData = {
        id: this.purchaseForm.id,
        contract_no: this.purchaseForm.contract_no,
        supplier: this.purchaseForm.supplier,
        product_name: this.purchaseForm.product_name,
        specification: this.purchaseForm.specification,
        quantity: this.purchaseForm.quantity,
        unit_price: this.purchaseForm.unit_price,
        amount: this.purchaseForm.amount,
        purchase_date: this.purchaseForm.purchase_date,
        arrival_date: this.purchaseForm.arrival_date,
        status: this.purchaseForm.status,
        notes: this.purchaseForm.notes
      };
      
      if (purchaseData.id) {
        await window.electronAPI.updatePurchase(purchaseData);
        this.showToast('采购记录已更新', 'success');
      } else {
        await window.electronAPI.addPurchase(purchaseData);
        this.showToast('采购记录添加成功', 'success');
      }
      
      this.showPurchaseModal = false;
      await this.loadPurchases();
      await this.loadOrders(); // 重新加载订单以更新成本和利润
    },
    
    async deletePurchase(id) {
      if (confirm('确定要删除这条采购记录吗？')) {
        await window.electronAPI.deletePurchase(id);
        await this.loadPurchases();
        await this.loadOrders(); // 重新加载订单以更新成本和利润
      }
    },
    
    
    async viewPurchases(contractNo) {
      this.selectedContractNo = contractNo;
      this.contractPurchases = await window.electronAPI.getPurchasesByContract(contractNo);
      this.showPurchasesListModal = true;
    },
    
    // 采购页面：点击合同号筛选
    filterByContractNo(contractNo) {
      this.purchaseSearch = contractNo;
      this.showToast(`已筛选合同号: ${contractNo}`, 'info');
    },
    
    // 订单风琴式展开
    toggleOrderAccordion(orderId) {
      this.expandedOrders[orderId] = !this.expandedOrders[orderId];
    },
    
    // 展开/收起所有订单
    toggleAllAccordions() {
      this.allExpanded = !this.allExpanded;
      const newState = {};
      this.filteredOrders.forEach(order => {
        newState[order.id] = this.allExpanded;
      });
      this.expandedOrders = newState;
    },
    
    // 获取订单的采购记录
    getOrderPurchases(contractNo) {
      return this.purchases.filter(p => p.contract_no === contractNo);
    },
    
    // ===== 供应商管理 =====
    async loadSuppliers() {
      this.suppliers = await window.electronAPI.getSuppliers();
    },
    
    openSupplierModal(supplier = {}) {
      this.supplierForm = {
        category: '工厂',
        ...supplier
      };
      this.showSupplierModal = true;
    },
    
    async saveSupplier() {
      if (!this.supplierForm.name) {
        this.showToast('请输入供应商名称', 'error');
        return;
      }
      
      // 转换为纯对象
      const supplierData = {
        id: this.supplierForm.id,
        name: this.supplierForm.name,
        contact: this.supplierForm.contact,
        phone: this.supplierForm.phone,
        category: this.supplierForm.category,
        main_products: this.supplierForm.main_products,
        notes: this.supplierForm.notes
      };
      
      if (supplierData.id) {
        await window.electronAPI.updateSupplier(supplierData);
        this.showToast('供应商信息已更新', 'success');
      } else {
        await window.electronAPI.addSupplier(supplierData);
        this.showToast('供应商添加成功', 'success');
      }
      
      this.showSupplierModal = false;
      await this.loadSuppliers();
    },
    
    async deleteSupplier(id) {
      if (confirm('确定要删除这个供应商吗？')) {
        await window.electronAPI.deleteSupplier(id);
        await this.loadSuppliers();
      }
    },
    
    // ===== 配置管理 =====
    async loadConfig() {
      this.config = await window.electronAPI.getConfig();
      this.configPath = await window.electronAPI.getConfigPath();
    },
    async loadBackupInfo() {
      try {
        this.backupsDir = await window.electronAPI.getBackupsDir() || '';
        this.backupList = await window.electronAPI.getBackupList() || [];
      } catch (e) {
        this.backupList = [];
      }
    },
    async backupNow() {
      this.backupLoading = true;
      this.backupResult = null;
      try {
        const r = await window.electronAPI.backupNow();
        this.backupResult = r;
        if (r && r.success) await this.loadBackupInfo();
      } finally {
        this.backupLoading = false;
      }
    },
    async restoreBackup(backupPath) {
      if (!confirm('确定要还原到此备份吗？当前数据将被覆盖，应用将立即重启。')) return;
      this.restoreLoading = true;
      try {
        const r = await window.electronAPI.restoreBackup(backupPath);
        if (r && !r.success) {
          alert('还原失败：' + (r.error || '未知错误'));
        }
      } finally {
        this.restoreLoading = false;
      }
    },
    
    async reloadConfig() {
      if (confirm('确定要从配置文件重新加载吗？未保存的更改将丢失。')) {
        this.config = await window.electronAPI.reloadConfig();
        alert('配置已重新加载！');
        // 重新加载订单以应用新配置
        await this.loadOrders();
      }
    },
    
    async saveConfig() {
      // 使用 JSON 深拷贝转换为纯对象
      const configData = JSON.parse(JSON.stringify(this.config));
      
      const success = await window.electronAPI.updateConfig(configData);
      if (success) {
        this.showToast('配置保存成功！', 'success');
        // 重新加载订单以应用新配置（重新计算利润）
        await this.loadOrders();
      } else {
        this.showToast('配置保存失败！', 'error');
      }
    },
    
    openCountryModal(index = null, country = {}) {
      this.countryForm = {
        index: index,
        name_cn: country.name_cn || '',
        name_en: country.name_en || ''
      };
      this.showCountryModal = true;
    },
    
    async saveCountry() {
      if (!this.countryForm.name_cn || !this.countryForm.name_en) {
        alert('请填写完整的国家信息');
        return;
      }
      
      const country = {
        name_cn: this.countryForm.name_cn,
        name_en: this.countryForm.name_en
      };
      
      if (this.countryForm.index !== null) {
        // 更新
        await window.electronAPI.updateCountry({
          index: this.countryForm.index,
          country: country
        });
      } else {
        // 添加
        await window.electronAPI.addCountry(country);
      }
      
      this.showCountryModal = false;
      await this.loadConfig();
    },
    
    async removeCountry(index) {
      if (confirm('确定要删除这个国家吗？')) {
        await window.electronAPI.removeCountry(index);
        await this.loadConfig();
      }
    },
    
    async initDefaultSuppliers() {
      if (confirm('确定要导入默认供应商吗？已存在的供应商不会被覆盖。')) {
        await window.electronAPI.initDefaultSuppliers();
        await this.loadSuppliers();
        this.showToast('默认供应商导入成功！', 'success');
      }
    },
    
    // ===== 筛选清空方法 =====
    clearCustomerFilters() {
      this.customerSearch = '';
    },
    
    clearOrderFilters() {
      this.orderSearch = '';
      this.orderStartDate = '';
      this.orderEndDate = '';
      // 恢复到当前月
      const now = new Date();
      this.orderMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    },
    
    clearPurchaseFilters() {
      this.purchaseSearch = '';
      this.purchaseStartDate = '';
      this.purchaseEndDate = '';
      // 恢复到当前月
      const now = new Date();
      this.purchaseMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      this.purchaseSupplier = '';
    },
    
    clearSupplierFilters() {
      this.supplierSearch = '';
    },
    
    // ===== Toast 提示 =====
    showToast(message, type = 'info') {
      // 创建 toast 元素
      const toast = document.createElement('div');
      toast.className = `toast ${type}`;
      toast.innerHTML = `
        <span style="font-size: 20px;">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
        <span>${message}</span>
      `;
      document.body.appendChild(toast);
      
      // 3秒后移除
      setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s reverse';
        setTimeout(() => {
          document.body.removeChild(toast);
        }, 300);
      }, 3000);
    },
    
    // ===== 数据导出 =====
    async exportData(type) {
      let data = [];
      let filename = '';
      
      if (type === 'customers') {
        data = this.filteredCustomers;
        filename = `客户列表_${new Date().toISOString().slice(0, 10)}.xlsx`;
      } else if (type === 'orders') {
        // 订单导出时带上采购信息
        data = this.filteredOrders.map(order => {
          const orderPurchases = this.getOrderPurchases(order.contract_no);
          return {
            ...order,
            purchases: orderPurchases
          };
        });
        filename = `订单列表_${new Date().toISOString().slice(0, 10)}.xlsx`;
      } else if (type === 'purchases') {
        data = this.filteredPurchases;
        filename = `采购记录_${new Date().toISOString().slice(0, 10)}.xlsx`;
      }
      
      if (data.length === 0) {
        this.showToast('没有数据可导出', 'error');
        return;
      }
      
      // 使用 JSON 深拷贝转换为纯对象，避免 Vue 响应式代理导致的克隆错误
      const plainData = JSON.parse(JSON.stringify(data));
      
      const result = await window.electronAPI.exportToExcel({ type, data: plainData, filename });
      
      if (result.success) {
        this.showToast('导出成功！', 'success');
      } else if (!result.canceled) {
        this.showToast('导出失败：' + (result.error || '未知错误'), 'error');
      }
    },
    
    // ===== 工具方法 =====
    setupKeyboardShortcuts() {
      document.addEventListener('keydown', (e) => {
        // Ctrl/Cmd + N: 新增（根据当前视图）
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
          e.preventDefault();
          if (this.currentView === 'customers') this.openCustomerModal();
          else if (this.currentView === 'orders') this.openOrderModal();
          else if (this.currentView === 'purchases') this.openPurchaseModal();
          else if (this.currentView === 'suppliers') this.openSupplierModal();
        }
        
        // ESC: 关闭所有模态框
        if (e.key === 'Escape') {
          this.showCustomerModal = false;
          this.showOrderModal = false;
          this.showPurchaseModal = false;
          this.showSupplierModal = false;
          this.showPurchasesListModal = false;
          this.showCountryModal = false;
          this.showTemplateModal = false;
        }
        
        // Ctrl/Cmd + S: 保存配置（仅在设置页面）
        if ((e.ctrlKey || e.metaKey) && e.key === 's' && this.currentView === 'settings') {
          e.preventDefault();
          this.saveConfig();
        }
      });
    },
    
    formatDate(dateStr) {
      if (!dateStr) return '-';
      return new Date(dateStr).toLocaleDateString('zh-CN');
    },
    
    formatDateTime(dateStr) {
      if (!dateStr) return '-';
      return new Date(dateStr).toLocaleString('zh-CN');
    }
  }
}).mount('#app');
