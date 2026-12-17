import { WmSApiCaex } from '../api/WmsApiCaex';

const WMSUrl = 'http://10.100.2.17:8095/api/WMS/'//produccion 10.100.2.17:8095 --pruebaÑ8096
const WMSUrlCaex = 'http://10.100.2.17:8095/api/WMSCAEX/'//produccion 10.100.2.17:8095 --pruebaÑ8096
const WMSSerigrafia = 'http://10.100.2.17:8095/api/WMSSerigrafia/'//produccion
const WMSMB = 'http://10.100.2.17:8095/api/WMSMB/'//produccion 10.100.2.17:8095 --pruebaÑ8096
const WMSURLRecepcionYUbicacionAx = 'http://10.100.2.17:8095/api/WMSRecepcionYUbicacionAX/'//produccion
const URLUbicacionRollos = 'http://10.100.2.17:8095/api/WMS_UbicacionRollos/'
const URLDiseñoEtiquetas = 'http://10.100.2.17:8095/api/WMS_DiseñoEtiqueta/'
const URLAuditoriaInterna = 'http://10.100.2.17:8095/api/IM_WMS_AuditoriaInterna/'//produccion
//const URLAuditoriaInterna = 'http://localhost:13274/api/IM_WMS_AuditoriaInterna/'//Dev
const URLEtiquetaUnidad = 'http://10.100.2.17:8095/api/IM_WMS_EtiquetaUnidad/'//produccion
//const URLEtiquetaUnidad = 'http://localhost:13274/api/IM_WMS_EtiquetaUnidad/'//Dev
const URLFlota = 'http://10.100.2.17:8095/api/IM_WMS_Flota/'//produccion 10.100.2.17:8095 --prueba 8096
//const URLFlota = 'http://10.100.2.17:8096/api/IM_WMS_Flota/'//prueba
//const URLFlota = 'http://localhost:13274/api/IM_WMS_Flota/'//Dev
//const WMSURLRecepcionYUbicacionAx = 'http://localhost:13274/api/WMSRecepcionYUbicacionAX/'//dev
//const URLDiseñoEtiquetas = 'http://localhost:13274/api/WMS_DiseñoEtiqueta/'//Dev
//const URLUbicacionRollos = 'http://localhost:13274/api/WMS_UbicacionRollos/'//Dev
//const WMSSerigrafia = 'http://localhost:13274/api/WMSSerigrafia/'
//const WMSUrl = 'http://localhost:13274/api/WMS/'//Dev

// const WMSMB = 'http://localhost:13274/api/WMSMB/'
export { WMSUrl,WMSUrlCaex ,WMSMB, WMSSerigrafia,URLUbicacionRollos,WMSURLRecepcionYUbicacionAx,URLDiseñoEtiquetas,URLAuditoriaInterna,URLEtiquetaUnidad,URLFlota};