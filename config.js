/**
 * =====================================================================
 *  FILE: config.js  —  SATU-SATUNYA FILE YANG PERLU KAMU UBAH
 * =====================================================================
 */
window.APP_CONFIG = {
  // Tempel alamat Web App dari Google Apps Script di antara tanda kutip.
  // Jika dibiarkan kosong, aplikasi berjalan dalam MODE DEMO (data contoh).
  API_URL: '',

  NAMA_APP: 'DataPintar',

  // Kartu dashboard. format: 'angka' atau 'rupiah'
  KPI: [
    { id: 'sales', label: 'Sales',      target: 'ts', actual: 'as', format: 'angka',  satuan: 'unit' },
    { id: 'ue',    label: 'Unit Entry', target: 'tu', actual: 'au', format: 'angka',  satuan: 'unit' },
    { id: 'part',  label: 'Sales Part', target: 'tp', actual: 'ap', format: 'rupiah', satuan: '' }
  ]
};
