const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 客户管理
  getCustomers: () => ipcRenderer.invoke('get-customers'),
  addCustomer: (customer) => ipcRenderer.invoke('add-customer', customer),
  updateCustomer: (customer) => ipcRenderer.invoke('update-customer', customer),
  deleteCustomer: (id) => ipcRenderer.invoke('delete-customer', id),
  
  // 订单管理
  getOrders: () => ipcRenderer.invoke('get-orders'),
  addOrder: (order) => ipcRenderer.invoke('add-order', order),
  updateOrder: (order) => ipcRenderer.invoke('update-order', order),
  deleteOrder: (id) => ipcRenderer.invoke('delete-order', id),
  
  // 采购记录管理
  getPurchases: () => ipcRenderer.invoke('get-purchases'),
  getPurchasesByContract: (contractNo) => ipcRenderer.invoke('get-purchases-by-contract', contractNo),
  addPurchase: (purchase) => ipcRenderer.invoke('add-purchase', purchase),
  updatePurchase: (purchase) => ipcRenderer.invoke('update-purchase', purchase),
  deletePurchase: (id) => ipcRenderer.invoke('delete-purchase', id),
  
  // 供应商管理
  getSuppliers: () => ipcRenderer.invoke('get-suppliers'),
  addSupplier: (supplier) => ipcRenderer.invoke('add-supplier', supplier),
  updateSupplier: (supplier) => ipcRenderer.invoke('update-supplier', supplier),
  deleteSupplier: (id) => ipcRenderer.invoke('delete-supplier', id),
  
  // 国家列表
  getCountries: () => ipcRenderer.invoke('get-countries'),
  
  // 产品管理
  getProducts: () => ipcRenderer.invoke('get-products'),
  addProduct: (product) => ipcRenderer.invoke('add-product', product),
  updateProduct: (product) => ipcRenderer.invoke('update-product', product),
  deleteProduct: (id) => ipcRenderer.invoke('delete-product', id),
  getProductCategories: () => ipcRenderer.invoke('get-product-categories'),
  addProductCategory: (category) => ipcRenderer.invoke('add-product-category', category),
  deleteProductCategory: (id) => ipcRenderer.invoke('delete-product-category', id),
  addStockMovement: (movement) => ipcRenderer.invoke('add-stock-movement', movement),
  getStockMovements: (productId) => ipcRenderer.invoke('get-stock-movements', productId),
  
  // 数据导出
  exportToExcel: (data) => ipcRenderer.invoke('export-to-excel', data),
  
  // 配置管理
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (config) => ipcRenderer.invoke('update-config', config),
  getConfigPath: () => ipcRenderer.invoke('get-config-path'),
  reloadConfig: () => ipcRenderer.invoke('reload-config'),
  addCountry: (country) => ipcRenderer.invoke('add-country', country),
  updateCountry: (data) => ipcRenderer.invoke('update-country', data),
  removeCountry: (index) => ipcRenderer.invoke('remove-country', index),
  initDefaultSuppliers: () => ipcRenderer.invoke('init-default-suppliers'),
  
  // 文件夹管理
  openCustomerFolder: (customer) => ipcRenderer.invoke('open-customer-folder', customer),
  openOrderFolder: (data) => ipcRenderer.invoke('open-order-folder', data),
  
  // 文档生成（统一：先选模板再导出）
  getTemplateList: () => ipcRenderer.invoke('get-template-list'),
  generateFromTemplate: (payload) => ipcRenderer.invoke('generate-from-template', payload),

  // 备份与还原
  backupNow: () => ipcRenderer.invoke('backup-now'),
  getBackupList: () => ipcRenderer.invoke('get-backup-list'),
  restoreBackup: (backupPath) => ipcRenderer.invoke('restore-backup', backupPath),
  getBackupsDir: () => ipcRenderer.invoke('get-backups-dir')
});
