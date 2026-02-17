const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

class ERPDatabase {
  constructor(dbPath, configManager) {
    this.dbPath = dbPath;
    this.configManager = configManager;
    this.db = null;
    this.initPromise = this.initialize();
  }

  async initialize() {
    const SQL = await initSqlJs();
    
    // 尝试加载现有数据库
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
    }
    
    this.initTables();
    this.migrateDatabase(); // 执行数据库迁移
  }

  migrateDatabase() {
    try {
      // 检查并添加缺失的列
      
      // 检查 customers 表结构
      const checkCustomerNo = this.db.exec("PRAGMA table_info(customers)");
      if (checkCustomerNo.length > 0) {
        const columns = checkCustomerNo[0].values.map(row => row[1]);
        if (!columns.includes('customer_no')) {
          console.log('添加 customer_no 列到 customers 表');
          this.db.run("ALTER TABLE customers ADD COLUMN customer_no TEXT UNIQUE");
          
          // 为现有客户生成编号（5位数字格式）
          const existingCustomers = this.db.exec("SELECT id FROM customers ORDER BY id");
          if (existingCustomers.length > 0) {
            existingCustomers[0].values.forEach((row, index) => {
              const customerId = row[0];
              const customerNo = 'C' + String(index + 1).padStart(5, '0');
              this.db.run("UPDATE customers SET customer_no = ? WHERE id = ?", [customerNo, customerId]);
            });
          }
        } else {
          // 检查是否需要更新客户编号格式（从3位升级到5位）
          const checkFormat = this.db.exec("SELECT customer_no FROM customers LIMIT 1");
          if (checkFormat.length > 0 && checkFormat[0].values.length > 0) {
            const sampleNo = checkFormat[0].values[0][0];
            // 如果是旧格式（C001），需要更新
            if (sampleNo && sampleNo.match(/^C\d{3}$/)) {
              console.log('更新客户编号格式从3位到5位');
              const allCustomers = this.db.exec("SELECT id, customer_no FROM customers ORDER BY id");
              if (allCustomers.length > 0) {
                allCustomers[0].values.forEach((row, index) => {
                  const customerId = row[0];
                  const newCustomerNo = 'C' + String(index + 1).padStart(5, '0');
                  this.db.run("UPDATE customers SET customer_no = ? WHERE id = ?", [newCustomerNo, customerId]);
                });
              }
            }
          }
        }
        
        // 检查其他可能缺失的列
        if (!columns.includes('zipcode')) {
          console.log('添加 zipcode 列到 customers 表');
          this.db.run("ALTER TABLE customers ADD COLUMN zipcode TEXT");
        }
        if (!columns.includes('city')) {
          console.log('添加 city 列到 customers 表');
          this.db.run("ALTER TABLE customers ADD COLUMN city TEXT");
        }
        if (!columns.includes('level')) {
          console.log('添加 level 列到 customers 表');
          this.db.run("ALTER TABLE customers ADD COLUMN level TEXT DEFAULT 'C'");
        }
        if (!columns.includes('notes')) {
          console.log('添加 notes 列到 customers 表');
          this.db.run("ALTER TABLE customers ADD COLUMN notes TEXT");
        }
      }
      
      this.saveDatabase();
      console.log('数据库迁移完成');
    } catch (error) {
      console.error('数据库迁移错误:', error);
    }
  }

  async ensureInitialized() {
    await this.initPromise;
  }

  saveDatabase() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  initTables() {
    // 客户表（用户管理）
    this.db.run(`
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_no TEXT UNIQUE,
        name TEXT NOT NULL,
        country TEXT,
        contact TEXT,
        phone TEXT,
        email TEXT,
        address TEXT,
        city TEXT,
        zipcode TEXT,
        level TEXT DEFAULT 'C',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 订单表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contract_no TEXT UNIQUE NOT NULL,
        customer_name TEXT NOT NULL,
        customer_no TEXT,
        country TEXT,
        sales_amount REAL NOT NULL,
        deposit_date TEXT,
        balance_date TEXT,
        payment_method TEXT,
        total_cost REAL DEFAULT 0,
        profit REAL DEFAULT 0,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_no) REFERENCES customers(customer_no)
      )
    `);

    // 采购记录表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        purchase_no TEXT UNIQUE NOT NULL,
        contract_no TEXT NOT NULL,
        supplier TEXT NOT NULL,
        product_name TEXT NOT NULL,
        specification TEXT,
        quantity REAL NOT NULL,
        unit_price REAL NOT NULL,
        amount REAL NOT NULL,
        purchase_date TEXT,
        arrival_date TEXT,
        status TEXT DEFAULT '待下单',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (contract_no) REFERENCES orders(contract_no)
      )
    `);

    // 供应商表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        contact TEXT,
        phone TEXT,
        category TEXT,
        main_products TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 国家列表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS countries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name_cn TEXT NOT NULL,
        name_en TEXT NOT NULL
      )
    `);

    // 产品管理表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_no TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        category TEXT,
        specification TEXT,
        unit TEXT DEFAULT '件',
        stock_quantity REAL DEFAULT 0,
        min_stock REAL DEFAULT 0,
        cost_price REAL DEFAULT 0,
        sale_price REAL DEFAULT 0,
        supplier_id INTEGER,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
      )
    `);

    // 产品分类表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS product_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 库存变动记录表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        type TEXT NOT NULL,
        quantity REAL NOT NULL,
        reference_no TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);
    
    // 初始化国家数据
    this.initCountries();
    
    this.saveDatabase();
  }
  
  initCountries() {
    const countries = this.configManager.get('countries') || [];
    
    try {
      for (const country of countries) {
        this.db.run('INSERT OR IGNORE INTO countries (name_cn, name_en) VALUES (?, ?)', 
                    [country.name_cn, country.name_en]);
      }
    } catch (e) {
      // 忽略重复插入错误
    }
  }

  // ===== 客户管理 =====
  async getCustomers() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM customers ORDER BY id DESC');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  async addCustomer(customer) {
    await this.ensureInitialized();
    
    // 自动生成客户编号（5位数字）
    const result = this.db.exec('SELECT COUNT(*) as count FROM customers');
    const count = result[0].values[0][0] + 1;
    const customerNo = 'C' + String(count).padStart(5, '0');
    
    // 确保所有值都不是 undefined
    this.db.run(
      `INSERT INTO customers (customer_no, name, country, contact, phone, email, address, city, zipcode, level, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerNo, 
        customer.name || '', 
        customer.country || null, 
        customer.contact || null,
        customer.phone || null, 
        customer.email || null, 
        customer.address || null, 
        customer.city || null,
        customer.zipcode || null, 
        customer.level || 'C', 
        customer.notes || null
      ]
    );
    
    const idResult = this.db.exec('SELECT last_insert_rowid() as id');
    const id = idResult[0].values[0][0];
    
    this.saveDatabase();
    return { id, customer_no: customerNo, ...customer };
  }

  async updateCustomer(customer) {
    await this.ensureInitialized();
    this.db.run(
      `UPDATE customers 
       SET name = ?, country = ?, contact = ?, phone = ?, email = ?, 
           address = ?, city = ?, zipcode = ?, level = ?, notes = ?
       WHERE id = ?`,
      [
        customer.name || '', 
        customer.country || null, 
        customer.contact || null, 
        customer.phone || null, 
        customer.email || null,
        customer.address || null, 
        customer.city || null,
        customer.zipcode || null, 
        customer.level || 'C', 
        customer.notes || null, 
        customer.id
      ]
    );
    this.saveDatabase();
    return customer;
  }

  async deleteCustomer(id) {
    await this.ensureInitialized();
    this.db.run('DELETE FROM customers WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 订单管理 =====
  async getOrders() {
    await this.ensureInitialized();
    const result = this.db.exec(`
      SELECT o.*, 
        (SELECT SUM(amount) FROM purchases WHERE contract_no = o.contract_no) as total_cost
      FROM orders o
      ORDER BY o.id DESC
    `);
    
    if (result.length > 0) {
      const orders = this.formatResults(result[0]);
      // 从配置读取汇率和到账率
      const exchangeRate = this.configManager.get('exchange_rate') || 6.8;
      const arrivalRate = this.configManager.get('arrival_rate') || 0.95;
      
      // 计算利润
      return orders.map(order => ({
        ...order,
        profit: (order.sales_amount * exchangeRate * arrivalRate - (order.total_cost || 0)).toFixed(2)
      }));
    }
    return [];
  }

  async addOrder(order) {
    await this.ensureInitialized();
    
    // 从配置读取前缀和后缀
    const prefix = this.configManager.get('contract_prefix') || 'OFUN';
    const suffix = this.configManager.get('contract_suffix') || 'Haven';
    
    // 自动生成合同号
    const year = new Date().getFullYear();
    const result = this.db.exec(`SELECT COUNT(*) as count FROM orders WHERE contract_no LIKE '${prefix}${year}%'`);
    const count = result[0].values[0][0] + 1;
    const contractNo = `${prefix}${year}${String(count).padStart(4, '0')}${suffix}`;
    
    this.db.run(
      `INSERT INTO orders (contract_no, customer_name, customer_no, country, sales_amount, 
                          deposit_date, balance_date, payment_method, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        contractNo, 
        order.customer_name || '', 
        order.customer_no || null, 
        order.country || null, 
        order.sales_amount || 0,
        order.deposit_date || null, 
        order.balance_date || null, 
        order.payment_method || null, 
        order.notes || null
      ]
    );
    
    const idResult = this.db.exec('SELECT last_insert_rowid() as id');
    const id = idResult[0].values[0][0];
    
    this.saveDatabase();
    return { id, contract_no: contractNo, ...order };
  }

  async updateOrder(order) {
    await this.ensureInitialized();
    this.db.run(
      `UPDATE orders 
       SET customer_name = ?, customer_no = ?, country = ?, sales_amount = ?,
           deposit_date = ?, balance_date = ?, payment_method = ?, notes = ?
       WHERE id = ?`,
      [
        order.customer_name || '', 
        order.customer_no || null, 
        order.country || null, 
        order.sales_amount || 0,
        order.deposit_date || null, 
        order.balance_date || null, 
        order.payment_method || null, 
        order.notes || null, 
        order.id
      ]
    );
    this.saveDatabase();
    return order;
  }

  async deleteOrder(id) {
    await this.ensureInitialized();
    // 先删除关联的采购记录
    const order = this.db.exec('SELECT contract_no FROM orders WHERE id = ?', [id]);
    if (order.length > 0) {
      const contractNo = order[0].values[0][0];
      this.db.run('DELETE FROM purchases WHERE contract_no = ?', [contractNo]);
    }
    this.db.run('DELETE FROM orders WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 采购记录管理 =====
  async getPurchases() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM purchases ORDER BY id DESC');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }
  
  async getPurchasesByContract(contractNo) {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM purchases WHERE contract_no = ? ORDER BY id DESC', [contractNo]);
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  async addPurchase(purchase) {
    await this.ensureInitialized();
    
    // 从配置读取前缀
    const prefix = this.configManager.get('purchase_prefix') || 'PO';
    
    // 自动生成采购单号
    const year = new Date().getFullYear();
    const result = this.db.exec(`SELECT COUNT(*) as count FROM purchases WHERE purchase_no LIKE '${prefix}${year}%'`);
    const count = result[0].values[0][0] + 1;
    const purchaseNo = `${prefix}${year}${String(count).padStart(4, '0')}`;
    
    this.db.run(
      `INSERT INTO purchases (purchase_no, contract_no, supplier, product_name, specification,
                             quantity, unit_price, amount, purchase_date, arrival_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        purchaseNo, 
        purchase.contract_no || '', 
        purchase.supplier || '', 
        purchase.product_name || '', 
        purchase.specification || null,
        purchase.quantity || 0, 
        purchase.unit_price || 0, 
        purchase.amount || 0, 
        purchase.purchase_date || null,
        purchase.arrival_date || null, 
        purchase.status || '待下单', 
        purchase.notes || null
      ]
    );
    
    const idResult = this.db.exec('SELECT last_insert_rowid() as id');
    const id = idResult[0].values[0][0];
    
    this.saveDatabase();
    return { id, purchase_no: purchaseNo, ...purchase };
  }

  async updatePurchase(purchase) {
    await this.ensureInitialized();
    this.db.run(
      `UPDATE purchases 
       SET contract_no = ?, supplier = ?, product_name = ?, specification = ?,
           quantity = ?, unit_price = ?, amount = ?, purchase_date = ?,
           arrival_date = ?, status = ?, notes = ?
       WHERE id = ?`,
      [
        purchase.contract_no || '', 
        purchase.supplier || '', 
        purchase.product_name || '', 
        purchase.specification || null,
        purchase.quantity || 0, 
        purchase.unit_price || 0, 
        purchase.amount || 0, 
        purchase.purchase_date || null,
        purchase.arrival_date || null, 
        purchase.status || '待下单', 
        purchase.notes || null, 
        purchase.id
      ]
    );
    this.saveDatabase();
    return purchase;
  }

  async deletePurchase(id) {
    await this.ensureInitialized();
    this.db.run('DELETE FROM purchases WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 供应商管理 =====
  async getSuppliers() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM suppliers ORDER BY id DESC');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  async addSupplier(supplier) {
    await this.ensureInitialized();
    this.db.run(
      `INSERT INTO suppliers (name, contact, phone, category, main_products, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        supplier.name || '', 
        supplier.contact || null, 
        supplier.phone || null, 
        supplier.category || null, 
        supplier.main_products || null, 
        supplier.notes || null
      ]
    );
    
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    const id = result[0].values[0][0];
    
    this.saveDatabase();
    return { id, ...supplier };
  }

  async updateSupplier(supplier) {
    await this.ensureInitialized();
    this.db.run(
      `UPDATE suppliers 
       SET name = ?, contact = ?, phone = ?, category = ?, main_products = ?, notes = ?
       WHERE id = ?`,
      [
        supplier.name || '', 
        supplier.contact || null, 
        supplier.phone || null, 
        supplier.category || null,
        supplier.main_products || null, 
        supplier.notes || null, 
        supplier.id
      ]
    );
    this.saveDatabase();
    return supplier;
  }

  async deleteSupplier(id) {
    await this.ensureInitialized();
    this.db.run('DELETE FROM suppliers WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 国家列表 =====
  async getCountries() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM countries ORDER BY id');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  // ===== 产品管理 =====
  async getProducts() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM products ORDER BY id DESC');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  async addProduct(product) {
    await this.ensureInitialized();
    
    // 自动生成产品编号
    const result = this.db.exec('SELECT COUNT(*) as count FROM products');
    const count = result[0].values[0][0] + 1;
    const productNo = 'P' + String(count).padStart(5, '0');
    
    this.db.run(
      `INSERT INTO products (product_no, name, category, specification, unit, 
                            stock_quantity, min_stock, cost_price, sale_price, supplier_id, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productNo,
        product.name || '',
        product.category || null,
        product.specification || null,
        product.unit || '件',
        product.stock_quantity || 0,
        product.min_stock || 0,
        product.cost_price || 0,
        product.sale_price || 0,
        product.supplier_id || null,
        product.notes || null
      ]
    );
    
    const idResult = this.db.exec('SELECT last_insert_rowid() as id');
    const id = idResult[0].values[0][0];
    
    this.saveDatabase();
    return { id, product_no: productNo, ...product };
  }

  async updateProduct(product) {
    await this.ensureInitialized();
    this.db.run(
      `UPDATE products 
       SET name = ?, category = ?, specification = ?, unit = ?,
           stock_quantity = ?, min_stock = ?, cost_price = ?, sale_price = ?,
           supplier_id = ?, notes = ?
       WHERE id = ?`,
      [
        product.name || '',
        product.category || null,
        product.specification || null,
        product.unit || '件',
        product.stock_quantity || 0,
        product.min_stock || 0,
        product.cost_price || 0,
        product.sale_price || 0,
        product.supplier_id || null,
        product.notes || null,
        product.id
      ]
    );
    this.saveDatabase();
    return product;
  }

  async deleteProduct(id) {
    await this.ensureInitialized();
    this.db.run('DELETE FROM products WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 产品分类 =====
  async getProductCategories() {
    await this.ensureInitialized();
    const result = this.db.exec('SELECT * FROM product_categories ORDER BY name');
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  async addProductCategory(category) {
    await this.ensureInitialized();
    this.db.run(
      'INSERT INTO product_categories (name, description) VALUES (?, ?)',
      [category.name || '', category.description || null]
    );
    
    const result = this.db.exec('SELECT last_insert_rowid() as id');
    const id = result[0].values[0][0];
    
    this.saveDatabase();
    return { id, ...category };
  }

  async deleteProductCategory(id) {
    await this.ensureInitialized();
    this.db.run('DELETE FROM product_categories WHERE id = ?', [id]);
    this.saveDatabase();
    return { success: true };
  }

  // ===== 库存变动 =====
  async addStockMovement(movement) {
    await this.ensureInitialized();
    this.db.run(
      `INSERT INTO stock_movements (product_id, type, quantity, reference_no, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [
        movement.product_id,
        movement.type,
        movement.quantity,
        movement.reference_no || null,
        movement.notes || null
      ]
    );
    
    // 更新产品库存
    const quantityChange = movement.type === '入库' ? movement.quantity : -movement.quantity;
    this.db.run(
      'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
      [quantityChange, movement.product_id]
    );
    
    this.saveDatabase();
  }

  async getStockMovements(productId) {
    await this.ensureInitialized();
    const result = this.db.exec(
      'SELECT * FROM stock_movements WHERE product_id = ? ORDER BY created_at DESC',
      [productId]
    );
    return result.length > 0 ? this.formatResults(result[0]) : [];
  }

  // 辅助方法：格式化查询结果
  formatResults(result) {
    const columns = result.columns;
    const values = result.values;
    
    return values.map(row => {
      const obj = {};
      columns.forEach((col, index) => {
        obj[col] = row[index];
      });
      return obj;
    });
  }
}

module.exports = ERPDatabase;
