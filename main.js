const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');
const Database = require('./src/database');
const ConfigManager = require('./src/config-manager');

let mainWindow;
let db;
let configManager;
let customersDir;
let purchaseDocsDir;
let templatesDir;
let userDataPath;
let userConfigPath;
let dbPath;
let backupsDir;
let lastBackupDatePath;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
  
  // 开发模式下打开调试工具
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(async () => {
  userDataPath = app.getPath('userData');
  userConfigPath = path.join(userDataPath, 'config.json');
  dbPath = path.join(userDataPath, 'erp.db');
  backupsDir = path.join(userDataPath, 'backups');
  lastBackupDatePath = path.join(userDataPath, 'last_backup_date.txt');
  const defaultConfigPath = path.join(__dirname, 'config.json');

  configManager = new ConfigManager(userConfigPath, defaultConfigPath);

  customersDir = path.join(userDataPath, 'customers');
  if (!fs.existsSync(customersDir)) {
    fs.mkdirSync(customersDir, { recursive: true });
  }

  purchaseDocsDir = path.join(userDataPath, 'purchase_orders');
  if (!fs.existsSync(purchaseDocsDir)) {
    fs.mkdirSync(purchaseDocsDir, { recursive: true });
  }

  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  templatesDir = path.join(__dirname, 'templates');

  db = new Database(dbPath, configManager);
  await db.ensureInitialized();

  createWindow();

  // 每天第一次打开软件自动备份
  const today = new Date().toISOString().slice(0, 10);
  let needBackup = true;
  if (fs.existsSync(lastBackupDatePath)) {
    const last = fs.readFileSync(lastBackupDatePath, 'utf8').trim();
    needBackup = last !== today;
  }
  if (needBackup) {
    try {
      db.saveDatabase();
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const backupName = `backup_${timestamp}`;
      const backupPath = path.join(backupsDir, backupName);
      fs.mkdirSync(backupPath, { recursive: true });
      fs.copyFileSync(dbPath, path.join(backupPath, 'erp.db'));
      if (fs.existsSync(userConfigPath)) {
        fs.copyFileSync(userConfigPath, path.join(backupPath, 'config.json'));
      }
      fs.writeFileSync(lastBackupDatePath, today, 'utf8');
      console.log('每日自动备份完成:', backupPath);
    } catch (err) {
      console.error('每日自动备份失败:', err);
    }
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ===== 文件夹管理辅助函数 =====
function sanitizeFolderName(name) {
  // 移除或替换不合法的文件名字符
  return name.replace(/[<>:"/\\|?*]/g, '_').trim();
}

function createCustomerFolder(customer) {
  try {
    // 格式: 国家_客户名_客户编号
    const country = sanitizeFolderName(customer.country || 'Unknown');
    const name = sanitizeFolderName(customer.name || 'Unknown');
    const folderName = `${country}_${name}_${customer.customer_no}`;
    const customerPath = path.join(customersDir, folderName);
    
    if (!fs.existsSync(customerPath)) {
      fs.mkdirSync(customerPath, { recursive: true });
      console.log('创建客户文件夹:', customerPath);
    }
    
    return { success: true, path: customerPath };
  } catch (error) {
    console.error('创建客户文件夹失败:', error);
    return { success: false, error: error.message };
  }
}

function createOrderFolder(order, customerInfo) {
  try {
    // 先找到客户文件夹
    const country = sanitizeFolderName(customerInfo.country || 'Unknown');
    const name = sanitizeFolderName(customerInfo.name || 'Unknown');
    const customerFolderName = `${country}_${name}_${customerInfo.customer_no}`;
    const customerPath = path.join(customersDir, customerFolderName);
    
    // 如果客户文件夹不存在，先创建
    if (!fs.existsSync(customerPath)) {
      fs.mkdirSync(customerPath, { recursive: true });
    }
    
    // 格式: 时间_订单编号
    const date = new Date(order.deposit_date || Date.now());
    const dateStr = date.getFullYear() + 
                    String(date.getMonth() + 1).padStart(2, '0') + 
                    String(date.getDate()).padStart(2, '0');
    const orderFolderName = `${dateStr}_${order.contract_no}`;
    const orderPath = path.join(customerPath, orderFolderName);
    
    if (!fs.existsSync(orderPath)) {
      fs.mkdirSync(orderPath, { recursive: true });
      console.log('创建订单文件夹:', orderPath);
    }
    
    return { success: true, path: orderPath };
  } catch (error) {
    console.error('创建订单文件夹失败:', error);
    return { success: false, error: error.message };
  }
}

// ===== 文档生成辅助函数 =====
function replacePlaceholders(str, context) {
  if (typeof str !== 'string') return str;
  return str.replace(/{{(\w+)}}/g, (match, key) => {
    const value = context[key];
    return value === undefined || value === null ? '' : String(value);
  });
}

function applyContextToWorkbook(workbook, context) {
  workbook.eachSheet(sheet => {
    sheet.eachRow(row => {
      row.eachCell(cell => {
        if (typeof cell.value === 'string') {
          cell.value = replacePlaceholders(cell.value, context);
        }
      });
    });
  });
}

// 获取 templates 目录下所有 .xlsx 模板文件名
function getTemplateList() {
  try {
    if (!templatesDir || !fs.existsSync(templatesDir)) {
      return [];
    }
    return fs.readdirSync(templatesDir).filter(f => f.endsWith('.xlsx'));
  } catch (error) {
    console.error('读取模板列表失败:', error);
    return [];
  }
}

// 根据订单构建占位符上下文（用于 PI/CI 等订单类模板）
async function buildOrderContext(order) {
  const customers = await db.getCustomers();
  const customer = customers.find(c => c.customer_no === order.customer_no);
  if (!customer) throw new Error('未找到对应客户信息，无法生成文档');
  const purchases = await db.getPurchasesByContract(order.contract_no);
  const totalPurchaseAmount = purchases.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0);
  const exchangeRate = configManager.get('exchange_rate') || 6.8;
  const arrivalRate = configManager.get('arrival_rate') || 0.95;
  return {
    TYPE: 'ORDER',
    CONTRACT_NO: order.contract_no || '',
    COMPANY_NAME: customer.name || '',
    CUSTOMER_NAME: customer.name || '',
    CUSTOMER_NO: order.customer_no || '',
    COUNTRY: order.country || customer.country || '',
    CITY: customer.city || '',
    RECIPIENT: customer.contact || '',
    ADDRESS: customer.address || '',
    ZIPCODE: customer.zipcode || '',
    PHONE: customer.phone || '',
    SALES_AMOUNT: order.sales_amount || '',
    DEPOSIT_DATE: order.deposit_date || '',
    BALANCE_DATE: order.balance_date || '',
    PAYMENT_METHOD: order.payment_method || '',
    TOTAL_PURCHASE_AMOUNT: totalPurchaseAmount.toFixed(2),
    EXCHANGE_RATE: exchangeRate,
    ARRIVAL_RATE: arrivalRate
  };
}

// 根据采购记录构建占位符上下文
function buildPurchaseContext(purchase) {
  return {
    PURCHASE_NO: purchase.purchase_no || '',
    CONTRACT_NO: purchase.contract_no || '',
    SUPPLIER: purchase.supplier || '',
    PRODUCT_NAME: purchase.product_name || '',
    SPECIFICATION: purchase.specification || '',
    QUANTITY: purchase.quantity || '',
    UNIT_PRICE: purchase.unit_price || '',
    AMOUNT: purchase.amount || '',
    PURCHASE_DATE: purchase.purchase_date || '',
    ARRIVAL_DATE: purchase.arrival_date || '',
    STATUS: purchase.status || '',
    NOTES: purchase.notes || ''
  };
}

// 统一：选择模板后导出（contextType: 'order' | 'purchase', data: 订单或采购纯对象）
async function generateFromTemplate(templateFile, contextType, data) {
  try {
    if (!templatesDir) throw new Error('Excel 模板目录未初始化');
    const templatePath = path.join(templatesDir, templateFile);
    if (!fs.existsSync(templatePath)) throw new Error(`找不到模板：${templateFile}`);
    const baseName = path.basename(templateFile, '.xlsx');
    let context;
    let folderPath;
    let fileName;
    
    if (contextType === 'order') {
      const customer = (await db.getCustomers()).find(c => c.customer_no === data.customer_no);
      if (!customer) throw new Error('未找到对应客户信息');
      const folderResult = createOrderFolder(data, customer);
      if (!folderResult.success) throw new Error(folderResult.error || '创建订单文件夹失败');
      folderPath = folderResult.path;
      context = await buildOrderContext(data);
      fileName = `${baseName}_${data.contract_no}.xlsx`;
    } else {
      // 采购发票：根据合同号找到对应的订单，保存到订单文件夹
      const orders = await db.getOrders();
      const order = orders.find(o => o.contract_no === data.contract_no);
      
      if (order) {
        // 找到订单，保存到订单文件夹
        const customer = (await db.getCustomers()).find(c => c.customer_no === order.customer_no);
        if (customer) {
          const folderResult = createOrderFolder(order, customer);
          if (folderResult.success) {
            folderPath = folderResult.path;
          } else {
            // 如果创建订单文件夹失败，回退到采购单目录
            folderPath = purchaseDocsDir;
          }
        } else {
          // 找不到客户，回退到采购单目录
          folderPath = purchaseDocsDir;
        }
      } else {
        // 找不到订单，回退到采购单目录
        if (!purchaseDocsDir) throw new Error('采购单目录未初始化');
        folderPath = purchaseDocsDir;
      }
      
      context = buildPurchaseContext(data);
      fileName = `${baseName}_${data.purchase_no}.xlsx`;
    }
    
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    applyContextToWorkbook(workbook, context);
    const filePath = path.join(folderPath, fileName);
    await workbook.xlsx.writeFile(filePath);
    
    // 生成后自动打开文件
    const { shell } = require('electron');
    await shell.openPath(filePath);
    
    return { success: true, path: filePath };
  } catch (error) {
    console.error('生成发票失败:', error);
    return { success: false, error: error.message };
  }
}

// ===== 客户管理 =====
ipcMain.handle('get-customers', () => {
  return db.getCustomers();
});

ipcMain.handle('add-customer', async (event, customer) => {
  const result = await db.addCustomer(customer);
  // 自动创建客户文件夹
  createCustomerFolder(result);
  return result;
});

ipcMain.handle('update-customer', (event, customer) => {
  return db.updateCustomer(customer);
});

ipcMain.handle('delete-customer', (event, id) => {
  return db.deleteCustomer(id);
});

// ===== 订单管理 =====
ipcMain.handle('get-orders', () => {
  return db.getOrders();
});

ipcMain.handle('add-order', async (event, order) => {
  const result = await db.addOrder(order);
  
  // 查询客户信息
  if (result.customer_no) {
    const customers = await db.getCustomers();
    const customer = customers.find(c => c.customer_no === result.customer_no);
    if (customer) {
      // 自动创建订单文件夹
      createOrderFolder(result, customer);
    }
  }
  
  return result;
});

ipcMain.handle('update-order', (event, order) => {
  return db.updateOrder(order);
});

ipcMain.handle('delete-order', (event, id) => {
  return db.deleteOrder(id);
});

// ===== 采购记录管理 =====
ipcMain.handle('get-purchases', () => {
  return db.getPurchases();
});

ipcMain.handle('get-purchases-by-contract', (event, contractNo) => {
  return db.getPurchasesByContract(contractNo);
});

ipcMain.handle('add-purchase', (event, purchase) => {
  return db.addPurchase(purchase);
});

ipcMain.handle('update-purchase', (event, purchase) => {
  return db.updatePurchase(purchase);
});

ipcMain.handle('delete-purchase', (event, id) => {
  return db.deletePurchase(id);
});

// ===== 供应商管理 =====
ipcMain.handle('get-suppliers', () => {
  return db.getSuppliers();
});

ipcMain.handle('add-supplier', (event, supplier) => {
  return db.addSupplier(supplier);
});

ipcMain.handle('update-supplier', (event, supplier) => {
  return db.updateSupplier(supplier);
});

ipcMain.handle('delete-supplier', (event, id) => {
  return db.deleteSupplier(id);
});

// ===== 国家列表 =====
ipcMain.handle('get-countries', () => {
  return db.getCountries();
});

// ===== 产品管理 =====
ipcMain.handle('get-products', () => {
  return db.getProducts();
});

ipcMain.handle('add-product', (event, product) => {
  return db.addProduct(product);
});

ipcMain.handle('update-product', (event, product) => {
  return db.updateProduct(product);
});

ipcMain.handle('delete-product', (event, id) => {
  return db.deleteProduct(id);
});

ipcMain.handle('get-product-categories', () => {
  return db.getProductCategories();
});

ipcMain.handle('add-product-category', (event, category) => {
  return db.addProductCategory(category);
});

ipcMain.handle('delete-product-category', (event, id) => {
  return db.deleteProductCategory(id);
});

ipcMain.handle('add-stock-movement', (event, movement) => {
  return db.addStockMovement(movement);
});

ipcMain.handle('get-stock-movements', (event, productId) => {
  return db.getStockMovements(productId);
});

// ===== 数据导出 =====
ipcMain.handle('export-to-excel', async (event, { type, data, filename }) => {
  try {
    const { dialog } = require('electron');
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出Excel',
      defaultPath: filename || 'export.xlsx',
      filters: [{ name: 'Excel文件', extensions: ['xlsx'] }]
    });

    if (result.canceled) {
      return { success: false, canceled: true };
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('数据');

    // 根据类型设置不同的列
    if (type === 'customers') {
      worksheet.columns = [
        { header: '客户编号', key: 'customer_no', width: 15 },
        { header: '公司名称', key: 'name', width: 25 },
        { header: '国家', key: 'country', width: 15 },
        { header: '城市', key: 'city', width: 15 },
        { header: '联系人', key: 'contact', width: 15 },
        { header: '电话', key: 'phone', width: 15 },
        { header: '邮箱', key: 'email', width: 25 },
        { header: '地址', key: 'address', width: 30 },
        { header: '邮编', key: 'zipcode', width: 10 },
        { header: '等级', key: 'level', width: 10 },
        { header: '备注', key: 'notes', width: 30 }
      ];
    } else if (type === 'orders') {
      // 订单导出：包含采购明细
      worksheet.columns = [
        { header: '合同号', key: 'contract_no', width: 20 },
        { header: '客户名称', key: 'customer_name', width: 25 },
        { header: '客户编号', key: 'customer_no', width: 15 },
        { header: '国家', key: 'country', width: 15 },
        { header: '外销金额(USD)', key: 'sales_amount', width: 15 },
        { header: '定金到账日期', key: 'deposit_date', width: 15 },
        { header: '尾款到账日期', key: 'balance_date', width: 15 },
        { header: '收款方式', key: 'payment_method', width: 15 },
        { header: '总成本(CNY)', key: 'total_cost', width: 15 },
        { header: '利润(CNY)', key: 'profit', width: 15 },
        { header: '备注', key: 'notes', width: 30 }
      ];
      
      // 添加订单数据和采购明细
      data.forEach(order => {
        // 添加订单主行
        worksheet.addRow({
          contract_no: order.contract_no,
          customer_name: order.customer_name,
          customer_no: order.customer_no,
          country: order.country,
          sales_amount: order.sales_amount,
          deposit_date: order.deposit_date,
          balance_date: order.balance_date,
          payment_method: order.payment_method,
          total_cost: order.total_cost,
          profit: order.profit,
          notes: order.notes
        });
        
        // 如果有采购记录，添加采购明细
        if (order.purchases && order.purchases.length > 0) {
          // 添加采购明细标题行
          const purchaseHeaderRow = worksheet.addRow({
            contract_no: '  📦 采购明细',
            customer_name: '供应商',
            customer_no: '产品名称',
            country: '规格',
            sales_amount: '数量',
            deposit_date: '单价',
            balance_date: '金额',
            payment_method: '采购日期',
            total_cost: '状态',
            profit: '',
            notes: '备注'
          });
          purchaseHeaderRow.font = { italic: true, color: { argb: 'FF666666' } };
          purchaseHeaderRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF0F4FF' }
          };
          
          // 添加每条采购记录
          order.purchases.forEach(purchase => {
            const purchaseRow = worksheet.addRow({
              contract_no: `    ${purchase.purchase_no}`,
              customer_name: purchase.supplier,
              customer_no: purchase.product_name,
              country: purchase.specification,
              sales_amount: purchase.quantity,
              deposit_date: purchase.unit_price,
              balance_date: purchase.amount,
              payment_method: purchase.purchase_date,
              total_cost: purchase.status,
              profit: '',
              notes: purchase.notes
            });
            purchaseRow.font = { color: { argb: 'FF666666' } };
            purchaseRow.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFFAFAFA' }
            };
          });
          
          // 添加空行分隔
          worksheet.addRow({});
        }
      });
      
      // 设置表头样式
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };
      
      await workbook.xlsx.writeFile(result.filePath);
      return { success: true, path: result.filePath };
    } else if (type === 'purchases') {
      worksheet.columns = [
        { header: '采购单号', key: 'purchase_no', width: 20 },
        { header: '合同号', key: 'contract_no', width: 20 },
        { header: '供应商', key: 'supplier', width: 20 },
        { header: '产品名称', key: 'product_name', width: 25 },
        { header: '规格', key: 'specification', width: 20 },
        { header: '数量', key: 'quantity', width: 10 },
        { header: '单价', key: 'unit_price', width: 12 },
        { header: '金额', key: 'amount', width: 15 },
        { header: '采购日期', key: 'purchase_date', width: 15 },
        { header: '到货日期', key: 'arrival_date', width: 15 },
        { header: '状态', key: 'status', width: 12 },
        { header: '备注', key: 'notes', width: 30 }
      ];
    } else if (type === 'products') {
      worksheet.columns = [
        { header: '产品编号', key: 'product_no', width: 15 },
        { header: '产品名称', key: 'name', width: 25 },
        { header: '分类', key: 'category', width: 15 },
        { header: '规格', key: 'specification', width: 20 },
        { header: '单位', key: 'unit', width: 10 },
        { header: '库存数量', key: 'stock_quantity', width: 12 },
        { header: '最低库存', key: 'min_stock', width: 12 },
        { header: '成本价', key: 'cost_price', width: 12 },
        { header: '销售价', key: 'sale_price', width: 12 },
        { header: '备注', key: 'notes', width: 30 }
      ];
      
      // 添加数据行
      worksheet.addRows(data);
    }

    // 设置表头样式（非订单类型）
    if (type !== 'orders') {
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };
      
      // 添加数据行
      worksheet.addRows(data);
    }

    await workbook.xlsx.writeFile(result.filePath);
    return { success: true, path: result.filePath };
  } catch (error) {
    console.error('导出Excel失败:', error);
    return { success: false, error: error.message };
  }
});

// ===== 配置管理 =====
ipcMain.handle('get-config', () => {
  return configManager.getAll();
});

ipcMain.handle('update-config', (event, config) => {
  return configManager.updateAll(config);
});

ipcMain.handle('get-config-path', () => {
  return configManager.configPath;
});

ipcMain.handle('reload-config', () => {
  return configManager.reload();
});

ipcMain.handle('add-country', (event, country) => {
  return configManager.addCountry(country);
});

ipcMain.handle('update-country', (event, { index, country }) => {
  return configManager.updateCountry(index, country);
});

ipcMain.handle('remove-country', (event, index) => {
  return configManager.removeCountry(index);
});

// ===== 初始化默认供应商 =====
ipcMain.handle('init-default-suppliers', async () => {
  const defaultSuppliers = configManager.get('default_suppliers');
  const existingSuppliers = await db.getSuppliers();
  
  // 只在没有供应商时初始化
  if (existingSuppliers.length === 0 && defaultSuppliers && defaultSuppliers.length > 0) {
    for (const supplier of defaultSuppliers) {
      try {
        await db.addSupplier(supplier);
      } catch (e) {
        // 忽略重复供应商错误
      }
    }
  }
  
  return { success: true };
});

// ===== 文件夹管理 & 文档生成 =====
ipcMain.handle('open-customer-folder', async (event, customer) => {
  const country = sanitizeFolderName(customer.country || 'Unknown');
  const name = sanitizeFolderName(customer.name || 'Unknown');
  const folderName = `${country}_${name}_${customer.customer_no}`;
  const customerPath = path.join(customersDir, folderName);
  
  if (fs.existsSync(customerPath)) {
    const { shell } = require('electron');
    await shell.openPath(customerPath);
    return { success: true, path: customerPath };
  } else {
    // 如果文件夹不存在，创建它
    createCustomerFolder(customer);
    const { shell } = require('electron');
    await shell.openPath(customerPath);
    return { success: true, path: customerPath };
  }
});

// 获取 templates 下所有 .xlsx 模板列表
ipcMain.handle('get-template-list', () => getTemplateList());

// 根据所选模板导出（弹出模板选择后调用）
ipcMain.handle('generate-from-template', async (event, { templateFile, contextType, data }) => {
  return await generateFromTemplate(templateFile, contextType, data);
});

ipcMain.handle('open-order-folder', async (event, { order, customer }) => {
  const country = sanitizeFolderName(customer.country || 'Unknown');
  const name = sanitizeFolderName(customer.name || 'Unknown');
  const customerFolderName = `${country}_${name}_${customer.customer_no}`;
  const customerPath = path.join(customersDir, customerFolderName);
  
  const date = new Date(order.deposit_date || Date.now());
  const dateStr = date.getFullYear() + 
                  String(date.getMonth() + 1).padStart(2, '0') + 
                  String(date.getDate()).padStart(2, '0');
  const orderFolderName = `${dateStr}_${order.contract_no}`;
  const orderPath = path.join(customerPath, orderFolderName);
  
  if (fs.existsSync(orderPath)) {
    const { shell } = require('electron');
    await shell.openPath(orderPath);
    return { success: true, path: orderPath };
  } else {
    // 如果文件夹不存在，创建它
    createOrderFolder(order, customer);
    const { shell } = require('electron');
    await shell.openPath(orderPath);
    return { success: true, path: orderPath };
  }
});

// ===== 备份与还原 =====
ipcMain.handle('backup-now', async () => {
  try {
    await db.ensureInitialized();
    db.saveDatabase();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const backupName = `backup_${timestamp}`;
    const backupPath = path.join(backupsDir, backupName);
    fs.mkdirSync(backupPath, { recursive: true });
    fs.copyFileSync(dbPath, path.join(backupPath, 'erp.db'));
    if (fs.existsSync(userConfigPath)) {
      fs.copyFileSync(userConfigPath, path.join(backupPath, 'config.json'));
    }
    return { success: true, path: backupPath, name: backupName };
  } catch (error) {
    console.error('备份失败:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-backup-list', () => {
  try {
    if (!fs.existsSync(backupsDir)) return [];
    const entries = fs.readdirSync(backupsDir, { withFileTypes: true });
    return entries
      .filter(e => e.isDirectory())
      .map(e => {
        const fullPath = path.join(backupsDir, e.name);
        const stat = fs.statSync(fullPath);
        return { name: e.name, path: fullPath, mtime: stat.mtime.getTime(), dateText: stat.mtime.toLocaleString('zh-CN') };
      })
      .sort((a, b) => b.mtime - a.mtime);
  } catch (error) {
    console.error('获取备份列表失败:', error);
    return [];
  }
});

ipcMain.handle('restore-backup', async (event, backupPath) => {
  try {
    const erpBackup = path.join(backupPath, 'erp.db');
    const configBackup = path.join(backupPath, 'config.json');
    if (!fs.existsSync(erpBackup)) {
      return { success: false, error: '备份中未找到 erp.db' };
    }
    await db.ensureInitialized();
    db.saveDatabase();
    db.close();
    fs.copyFileSync(erpBackup, dbPath);
    if (fs.existsSync(configBackup)) {
      fs.copyFileSync(configBackup, userConfigPath);
    }
    configManager.reload();
    app.relaunch();
    app.quit();
    return { success: true, needRestart: true };
  } catch (error) {
    console.error('还原失败:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-backups-dir', () => backupsDir);
