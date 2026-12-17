import { createStackNavigator } from '@react-navigation/stack'
import React from 'react'
import { LoginScreen } from '../screens/LoginScreen';
import { MenuScreen } from '../screens/MenuScreen';
import { SeleccionarDiarioScreen } from '../screens/Diario Salida/SeleccionarDiarioScreen';
import { IngresarLineasScreen } from '../screens/Diario Salida/IngresarLineasScreen';
import { TelaoptionScreen } from '../screens/Despacho Tela/TelaoptionScreen';
import { TelaPickingScreen } from '../screens/Despacho Tela/Opciones/telaPickingScreen';
import { TelaPackingScreen } from '../screens/Despacho Tela/Opciones/Packing/TelaPackingScreen';
import { CamionChoferScreen } from '../screens/Despacho Tela/Opciones/Packing/CamionChoferScreen';
import { TelaReceiveScreen } from '../screens/Despacho Tela/Opciones/TelaReceiveScreen';
import { SeleccionarTrasladosScreen } from '../screens/Despacho Tela/SeleccionarTraslados';
import { EstadoTrasladosScreen } from '../screens/Despacho Tela/Opciones/EstadoTrasladosScreen';
import { EstadotelaScreen } from '../screens/Despacho Tela/Opciones/EstadotelaScreen';
import { RollosDespachoScreen } from '../screens/Despacho Tela/Opciones/Packing/RollosDespachoScreen';
import { ReduccionCajasScreen } from '../screens/Reduccion Cajas/ReduccionCajasScreen';
import { MenuDespachoPTScreen } from '../screens/DespachoPT/MenuDespachoPTScreen';
import { DespachoPTPickingScreen } from '../screens/DespachoPT/Picking/DespachoPTPickingScreen';
import { DespachoPTEstatusOP } from '../screens/DespachoPT/EstatusOP/DespachoPTEstatusOP';
import { DespachoPTPackingCamionChofer } from '../screens/DespachoPT/Packing/DespachoPTPackingCamionChofer';
import { DespachoPTOrdenesRecibir } from '../screens/DespachoPT/Recibir/DespachoPTOrdenesRecibir';
import { DespachoPTPacking } from '../screens/DespachoPT/Packing/DespachoPTPacking';
import { SeleccionarDiariosEntradaScreen } from '../screens/DiarioEntrada/SeleccionarDiariosEntradaScreen';
import { IngresarLineasDiarioEntrada } from '../screens/DiarioEntrada/IngresarLineasDiarioEntrada';
import { SeleccionarDiarioTransferirScreen } from '../screens/DiarioTransferir/SeleccionarDiarioTransferirScreen';
import { IngresarLineasDiarioTransferir } from '../screens/DiarioTransferir/IngresarLineasDiarioTransferir';
import { DespachoPTRecibir } from '../screens/DespachoPT/Recibir/DespachoPTRecibir';
import { DespachoPTAuditoria } from '../screens/DespachoPT/Auditoria/DespachoPTAuditoria';
import { DespachoPTAuditoriaCajas } from '../screens/DespachoPT/Auditoria/DespachoPTAuditoriaCajas';
import { DespachoPTAuditoriaCajasLineas } from '../screens/DespachoPT/Auditoria/DespachoPTAuditoriaCajasLineas';
import { DespachoPTConsultaOPDespachos } from '../screens/DespachoPT/ConsultaOP/DespachoPTConsultaOPDespachos';
import { DespachoPTConsultaOPDetalle } from '../screens/DespachoPT/ConsultaOP/DespachoPTConsultaOPDetalle';
import { ReduccionCajasScreen2 } from '../screens/Reduccion Cajas/ReduccionCajasScreen2';
import { BusquedaRolloAXScreen } from '../screens/BusquedaRolloAX/BusquedaRolloAXScreen';
import { DespachoRecibidoLiquidacionScreen } from '../screens/DespachoPT/Liquidacion/DespachoRecibidoLiquidacionScreen';
import { OrdenesLiquidacionScreen } from '../screens/DespachoPT/Liquidacion/OrdenesLiquidacionScreen';
import { DestalleOrdenLiquidacionScreen } from '../screens/DespachoPT/Liquidacion/DestalleOrdenLiquidacionScreen';
import { DiariosinventarioCiclicoTelaScreen } from '../screens/ModuloTela/InventarioCiclicoTela/DiariosinventarioCiclicoTelaScreen';
import { DetalleInventarioCliclicoTelaScreen } from '../screens/ModuloTela/InventarioCiclicoTela/DetalleInventarioCliclicoTelaScreen';
import { AgregarInventarioCiclicoTelaScreen } from '../screens/ModuloTela/InventarioCiclicoTela/AgregarInventarioCiclicoTelaScreen';
import { RecepcionUbicacionCajasScreen } from '../screens/RecepcionUbicacionCajas/RecepcionUbicacionCajasScreen';
import { DeclaracionEnvioScreen } from '../screens/DeclaracionEnvio/DeclaracionEnvioScreen';
import { ControlCajaEtiquetasScreen } from '../screens/ControlCajasEtiqueta/ControlCajaEtiquetasScreen';
import { AuditoriaCajaDenimScreen } from '../screens/AuditoriaCajaDenim/AuditoriaCajaDenimScreen';
import { AuditoriaInternaScreen } from '../screens/AuditoriaInterna/AuditoriaInternaScreen';
import { ReciclajeCajasScreen } from '../screens/ReciclajeCajas/ReciclajeCajasScreen';
import { EnviarReciclajeCajaScreen } from '../screens/ReciclajeCajas/EnviarReciclajeCajaScreen';
import { RecibirReciclajeCajasScreen } from '../screens/ReciclajeCajas/RecibirReciclajeCajasScreen';
import { MenuDevoluciones } from '../screens/Devoluciones/DevolucionCalidad/MenuDevoluciones';
import { RecibirPlantaDevoluciones } from '../screens/Devoluciones/DevolucionCalidad/RecibirPlanta/RecibirPlantaDevoluciones';
import { RecibirPlantaDevolucionesDetalle } from '../screens/Devoluciones/DevolucionCalidad/RecibirPlanta/RecibirPlantaDevolucionesDetalle';
import { AuditoriaDevolucionesScreen } from '../screens/Devoluciones/DevolucionCalidad/Auditoria/AuditoriaDevolucionScreen';
import { AuditoriaDevolucionDetalle } from '../screens/Devoluciones/DevolucionCalidad/Auditoria/AuditoriaDevolucionDetalle';
import { TrackingDevolucion } from '../screens/Devoluciones/DevolucionCalidad/Tracking/TrackingDevolucion';
import { EnviarDevolucion } from '../screens/Devoluciones/DevolucionCalidad/Enviar/EnviarDevolucion';
import { DevolucionesRecibirCD } from '../screens/Devoluciones/DevolucionCalidad/RecibirCD/DevolucionesRecibirCD';
import { DevolucionRecibirCDDetalle } from '../screens/Devoluciones/DevolucionCalidad/RecibirCD/DevolucionRecibirCDDetalle';
import { MenuPrincipalDevolucion } from '../screens/Devoluciones/MenuPrincipalDevolucion';
import { DevolucionesPrimera } from '../screens/Devoluciones/DevolucionPrimera/DevolucionesPrimera';
import { DevolucionprimeraDetalle } from '../screens/Devoluciones/DevolucionPrimera/DevolucionprimeraDetalle';
import { ConsolidacionAuditoriaScreen } from '../screens/Devoluciones/DevolucionCalidad/ConsolidacionAuditoria/ConsolidacionAuditoriaScreen';
import { AuditoriaDevolucion_Detalle } from '../screens/Devoluciones/DevolucionCalidad/Auditoria/AuditoriaDevolucion_Detalle';
import { AuditoriaDevolucionDefecto } from '../screens/Devoluciones/DevolucionCalidad/Auditoria/AuditoriaDevolucionDefecto';
import { CAEXCrearGuiaScreen } from '../screens/CAEX/CAEXCrearGuiaScreen';
import { ReimpresionEtiquetasCaex } from '../screens/CAEX/ReimpresionEtiquetasCaex';
import { ReceptionTelaScreen, ReceptionTelaDetalle } from '../screens/ReceptionTela/ReceptionTelaDiario';
import { MenuMB } from '../screens/RecepcionMB/MenuMB';
import { PackingMB } from '../screens/RecepcionMB/Menu/Despacho/Packing/PackingMB';
import { PickingMB } from '../screens/RecepcionMB/Menu/Despacho/Picking/PickingMB';
import { RecepcionMBScreen } from '../screens/RecepcionMB/Menu/RecepcionMBScreen';
import { DespachosMB } from '../screens/RecepcionMB/Menu/DespachosMB';
import { MenuDespachoMB } from '../screens/RecepcionMB/Menu/Despacho/MenuDespacho';
import { ReceptionTelaMenu } from '../screens/ReceptionTela/ReceptionTelaMenu';
import { ReceptionTelaVendrollScreen, ReceptionTelaVendrollDetalle } from '../screens/ReceptionTela/ReceptionTelaVendroll';
import { ConsultaPorBaseScreen } from '../screens/GestionSerigrafia/ConsultaPorBase';
import { MenuFlujoProcesoScreen } from '../screens/GestionSerigrafia/MenuFlujoProceso';
import { ConsultaInicioPorOPsBaseScreen } from '../screens/GestionSerigrafia/InicioOp/CosultaInicioOpsPorBase';
import { ConsultaConsolidadoOpPorColorScreen } from '../screens/GestionSerigrafia/PreparaciónOP/ConsultaConsolidadoOpPorColor';
import { ReimpresionEtiquetasScreen } from '../screens/RecepcionMB/Menu/ReimpresionEtiquetas';
import { ConsultaTerminarOpsPorBaseScreen } from '../screens/GestionSerigrafia/TerminarOp/ConsultaTerminarOpsPorBase';
import { MenuGestionSerigrafiaScreen } from '../screens/GestionSerigrafia/MenuGestionSerigrafiaScreen';
import { MenuTrasladoSCreen } from '../screens/GestionSerigrafia/Despacho/MenuTrasladoSCreen';
import { ConsultaCreacionTrasladosScreen } from '../screens/GestionSerigrafia/Despacho/CrearTraslados/ConsultaCreacionTraslados';
import { CreacionDespachoPakingScreen } from '../screens/GestionSerigrafia/Despacho/CrearDespacho/CreacionDespachoPaking';
import { CrearDiariosCreen } from '../screens/GestionSerigrafia/Despacho/CrearDiarios/ConsultaCrearDiarios';
import { DespachoEnviarTrasladoScreen } from '../screens/GestionSerigrafia/Despacho/EnviarTralados/DespachoEnviarTraslado';
import { DespachoRecibirTrasladoScreen } from '../screens/GestionSerigrafia/Despacho/RecibirTraslado/DespachoRecibirTraslado';
import { EscorgerTrasladoParaRecibirScreen } from '../screens/GestionSerigrafia/Despacho/RecibirTraslado/EscogerDespacho';
import { ConsultaTrasladoCreadosScreen } from '../screens/GestionSerigrafia/Despacho/TrasladosCreados/ConsultaTrasladosCreados';
import { ImpresionEtiquetasRollosScreen } from '../screens/ModuloTela/ImpresionEtiquetasRollos/ImpresionEtiquetasRollosScreen';
import { MenuRecepcionYUbiacionScreen } from '../screens/RecepcionYUbicacionAX/MenuRecepcionYUbiacionScreen';
import { RecepcionTrasladosScreen } from '../screens/RecepcionYUbicacionAX/RecepcionTraslados/RecepcionTrasladosScreen';
import { DetalleRecibirTrasladoScreen } from '../screens/RecepcionYUbicacionAX/RecepcionTraslados/DetalleRecibirTrasladoScreen';
import { DiariosModuleScreen } from '../screens/MenuModulos/DiariosModule';
import { EmpaqueYDespachoScreen } from '../screens/MenuModulos/EmpaqueYDespacho';
import { TelaModuleScreen } from '../screens/MenuModulos/TelaModule';
import { GuiasTrasportesScreen } from '../screens/MenuModulos/Guias Transportes';
import { ReimpresionEtiquetasClienteScreen } from '../screens/ReimpresionEtiquetaCliente/ReimpresiónEtiquetaClient'
import { CambioUbicacionTelaScreen } from '../screens/ModuloTela/CambioUbicacionTela/CambioUbicacionTelaScreen';
import { ConsultarUbicacionRollosScreen } from '../screens/ModuloTela/ConsultaUbicacionRollo/ConsultarUbicacionRollosScreen';
import { DiseñoParaImprimirEtiquetasUbicacionScreen } from '../screens/ModuloDiseñoEtiquetaAImprimir/DiseñoParaImprimirEtiquetasUbicacion/DiseñoParaImprimirEtiquetasUbicacionScreen';
import { DiseñoEtiquetasEImpresionModule } from '../screens/MenuModulos/DiseñoEtiquetasEImpresionModule';
import { EtiquetaUnidadScreen } from '../screens/ModuloDiseñoEtiquetaAImprimir/EtiquetaUnidad/EtiquetaUnidadScreen';
import { ConsultaDiairosAbiertosScreen } from '../screens/ModuloTela/DiariosAbiertos/ConsultaDiariosAbiertos';
import { DetalleDiarioMovimientoScreen } from '../screens/ModuloTela/DiariosAbiertos/ConsultaDetalleDiarioMovimiento';
import { FlotaInicioScreen } from '../screens/Flota/FlotaInicioScreen';
import { FlotaCamionScreen } from '../screens/Flota/FlotaCamionScreen';
import { FlotaMantenimientoScreen } from '../screens/Flota/FlotaMantenimientoScreen';
import { FlotaMantenimientoExitoScreen } from '../screens/Flota/FlotaMantenimientoExitoScreen';
import { FlotaChecklistScreen } from '../screens/Flota/FlotaChecklistScreen';
import { FlotaChecklistResultadoScreen } from '../screens/Flota/FlotaChecklistResultadoScreen';
import { FlotaComprobanteScreen } from '../screens/Flota/FlotaComprobanteScreen';
import { FlotaCombustibleScreen } from '../screens/Flota/FlotaCombustibleScreen';
import { FlotaCombustibleExitoScreen } from '../screens/Flota/FlotaCombustibleExitoScreen';
import { FlotaReportarFallaScreen } from '../screens/Flota/FlotaReportarFallaScreen';
import { FlotaChecklistResultadoParams, FlotaCombustibleExitoParams, FlotaComprobanteParams, FlotaMantenimientoExitoParams } from '../interfaces/Flota/FlotaInterface';
export type RootStackParams = {
    LoginScreen: undefined,
    MenuScreen: undefined,
    SeleccionarDiarioScreen: undefined,
    IngresarLineasScreen: undefined,
    TelaOptionScreen: undefined,
    TelaPickingScreen: undefined
    TelaPackingScreen: undefined
    CamionChoferScreen: undefined
    TelaReceiveScreen: undefined,
    Seleccionartraslados: undefined
    EstadoTrasladoScreen: undefined
    EstadotelaScreen: undefined,
    RollosDespachoScreen: undefined,
    ReduccionCajasScreen: undefined,
    ReduccionCajasScreen2: undefined,
    MenuDespachoPTScreen: undefined,
    DespachoPTPickingScreen: undefined,
    DespachoPTEstatusOP: undefined,
    DespachoPTPackingCamionChofer: undefined,
    DespachoPTOrdenesRecibir: undefined,
    DespachoPTPacking: undefined,
    SeleccionarDiariosEntradaScreen: undefined,
    IngresarLineasDiarioEntrada: undefined,
    SeleccionarDiarioTransferirScreen: undefined,
    IngresarLineasDiarioTransferir: undefined,
    DespachoPTRecibir: undefined,
    DespachoPTAuditoria: undefined,
    DespachoPTAuditoriaCajas: undefined,
    DespachoPTAuditoriaCajasLineas: undefined,
    DespachoPTConsultaOPDespachos: undefined,
    DespachoPTConsultaOPDetalle: undefined,
    BusquedaRolloAXScreen: undefined,
    DespachoRecibidoLiquidacionScreen: undefined,
    OrdenesLiquidacionScreen: undefined,
    DestalleOrdenLiquidacionScreen: undefined,
    DiariosinventarioCiclicoTelaScreen: undefined,
    DetalleInventarioCliclicoTelaScreen: undefined,
    AgregarInventarioCiclicoTelaScreen: undefined,
    RecepcionUbicacionCajasScreen: undefined,
    DeclaracionEnvioScreen: undefined,
    ControlCajaEtiquetasScreen: undefined,
    AuditoriaCajaDenimScreen: undefined,
    AuditoriaInternaScreen: undefined,
    ReciclajeCajasScreen: undefined,
    EnviarReciclajeCajaScreen: undefined,
    RecibirReciclajeCajasScreen: undefined,
    MenuDevoluciones: undefined,
    RecibirPlantaDevoluciones: undefined,
    RecibirPlantaDevolucionesDetalle: undefined,
    AuditoriaDevolucionesScreen: undefined,
    AuditoriaDevolucionDetalle: undefined,
    TrackingDevolucion: undefined,
    EnviarDevolucion: undefined,
    DevolucionesRecibirCD: undefined,
    DevolucionRecibirCDDetalle: undefined,
    MenuPrincipalDevolucion: undefined,
    DevolucionesPrimera: undefined,
    DevolucionprimeraDetalle: undefined,
    ConsolidacionAuditoriaScreen: undefined,
    AuditoriaDevolucion_Detalle: undefined,
    AuditoriaDevolucionDefecto: undefined,
    CAEXCrearGuiaScreen: undefined,
    ReimpresionEtiquetasCaex: undefined,
    RecepcionMBScreen: undefined,
    ReceptionTelaScreen: undefined,
    ReceptionTelaDetalle: undefined
    DespachosMB: undefined,
    MenuMB: undefined,
    PickingMB: undefined,
    PackingMB: undefined,
    MenuDespachoMB: undefined,
    ReceptionTelaMenu: undefined,
    ReceptionTelaVendroll: undefined,
    ReceptionTelaVendrollDetalle: undefined,
    ConsultaPorBaseScreen: undefined,
    MenuFlujoProcesoScreen: undefined,
    ConsultaInicioPorOPsBaseScreen: undefined,
    ConsultaConsolidadoOpPorColorScreen: undefined,
    ConsultaTerminarOpsPorBaseScreen: undefined,
    ReimpresionEtiquetasScreen: undefined,
    MenuGestionSerigrafiaScreen: undefined,
    MenuTrasladoSCreen: undefined,
    ConsultaCreacionTrasladosScreen: undefined,
    CreacionDespachoPakingScreen: undefined,
    CrearDiariosCreen: undefined,
    DespachoEnviarTrasladoScreen: undefined,
    DespachoRecibirTrasladoScreen: undefined,
    EscorgerTrasladoParaRecibirScreen: undefined,
    ConsultaTrasladoCreadosScreen: undefined,
    ImpresionEtiquetasRollosScreen: undefined,
    MenuRecepcionYUbiacionScreen: undefined,
    RecepcionTrasladosScreen: undefined,
    DetalleRecibirTrasladoScreen: undefined,
    DiariosModuleScreen: undefined,
    EmpaqueYDespachoScreen: undefined,
    TelaModuleScreen: undefined,
    GuiasTrasportesScreen: undefined,
    ReimpresionEtiquetasClienteScreen: undefined,
    CambioUbicacionTelaScreen: undefined,
    ConsultarUbicacionRollosScreen: undefined,
    DiseñoParaImprimirEtiquetasUbicacionScreen: undefined,
    DiseñoEtiquetasEImpresionModule: undefined,
    EtiquetaUnidadScreen: undefined,
    ConsultaDiairosAbiertosScreen: undefined,
    DetalleDiarioMovimientoScreen: undefined,
    // Flota de camiones (motorista)
    FlotaInicioScreen: { forzarBusqueda?: boolean } | undefined,
    FlotaCamionScreen: { camionId: number, aviso?: string },
    FlotaMantenimientoScreen: { camionId: number, usarBorrador?: boolean },
    FlotaMantenimientoExitoScreen: FlotaMantenimientoExitoParams,
    FlotaChecklistScreen: { camionId: number },
    FlotaChecklistResultadoScreen: FlotaChecklistResultadoParams,
    FlotaComprobanteScreen: FlotaComprobanteParams,
    FlotaCombustibleScreen: { camionId: number },
    FlotaCombustibleExitoScreen: FlotaCombustibleExitoParams,
    FlotaReportarFallaScreen: { camionId: number }
}

const Stack = createStackNavigator<RootStackParams>();

export const Navigation = () => {
    return (
        <Stack.Navigator
            screenOptions={{
                headerShown: false
            }}
        >

            {/* Login y Menu principal Screens */}
            <Stack.Screen name='LoginScreen' options={{ title: 'LoginScreen' }} component={LoginScreen} />
            <Stack.Screen name='MenuScreen' options={{ title: 'MenuScreen' }} component={MenuScreen} />
            {/*Modulos Screens */}
            <Stack.Screen name='DiariosModuleScreen' options={{ title: 'DiariosModuleScreen' }} component={DiariosModuleScreen} />
            <Stack.Screen name='EmpaqueYDespachoScreen' options={{ title: 'EmpaqueYDespachoScreen' }} component={EmpaqueYDespachoScreen} />
            <Stack.Screen name='TelaModuleScreen' options={{ title: 'TelaModuleScreen' }} component={TelaModuleScreen} />
            <Stack.Screen name='GuiasTrasportesScreen' options={{ title: 'GuiasTrasportesScreen' }} component={GuiasTrasportesScreen} />
            {/* ModuloTela */}
            {/* Recepcion Tela */}
            <Stack.Screen name='ReceptionTelaMenu' options={{ title: 'ReceptionTelaMenu' }} component={ReceptionTelaMenu} />
            <Stack.Screen name='ReceptionTelaScreen' options={{ title: 'ReceptionTelaScreen' }} component={ReceptionTelaScreen} />
            <Stack.Screen name='ReceptionTelaDetalle' options={{ title: 'ReceptionTelaDetalle' }} component={ReceptionTelaDetalle} />
            <Stack.Screen name='ReceptionTelaVendroll' options={{ title: 'ReceptionTelaVendroll' }} component={ReceptionTelaVendrollScreen} />
            <Stack.Screen name='ReceptionTelaVendrollDetalle' options={{ title: 'ReceptionTelaVendrollDetalle' }} component={ReceptionTelaVendrollDetalle} />
            {/*Inventario cilico tela */}
            <Stack.Screen name='DiariosinventarioCiclicoTelaScreen' options={{ title: 'DiariosinventarioCiclicoTelaScreen' }} component={DiariosinventarioCiclicoTelaScreen} />
            <Stack.Screen name='DetalleInventarioCliclicoTelaScreen' options={{ title: 'DetalleInventarioCliclicoTelaScreen' }} component={DetalleInventarioCliclicoTelaScreen} />
            <Stack.Screen name='AgregarInventarioCiclicoTelaScreen' options={{ title: 'AgregarInventarioCiclicoTelaScreen' }} component={AgregarInventarioCiclicoTelaScreen} />
            {/*Cambio Ubiacion y Consulta de por Ubiación Rollos */}
            <Stack.Screen name='CambioUbicacionTelaScreen' options={{ title: 'CambioUbicacionTelaScreen' }} component={CambioUbicacionTelaScreen} />
            <Stack.Screen name='ConsultarUbicacionRollosScreen' options={{ title: 'ConsultarUbicacionRollosScreen' }} component={ConsultarUbicacionRollosScreen} />
            {/*Otras pantallas*/}
            <Stack.Screen name='ConsultaDiairosAbiertosScreen' options={{ title: 'ConsultaDiairosAbiertosScreen' }} component={ConsultaDiairosAbiertosScreen} />
            <Stack.Screen name='ReimpresionEtiquetasClienteScreen' options={{ title: 'ReimpresionEtiquetasClienteScreen' }} component={ReimpresionEtiquetasClienteScreen} />
            <Stack.Screen name='ImpresionEtiquetasRollosScreen' options={{ title: 'ImpresionEtiquetasRollosScreen' }} component={ImpresionEtiquetasRollosScreen} />
            <Stack.Screen name='DetalleDiarioMovimientoScreen' options={{ title: 'DetalleDiarioMovimientoScreen' }} component={DetalleDiarioMovimientoScreen} />
            {/* Screens */}
            <Stack.Screen name='SeleccionarDiarioScreen' options={{ title: 'SeleccionarDiarioScreen' }} component={SeleccionarDiarioScreen} />
            <Stack.Screen name='IngresarLineasScreen' options={{ title: 'IngresarLineasScreen' }} component={IngresarLineasScreen} />
            <Stack.Screen name='TelaOptionScreen' options={{ title: 'TelaOptionScreen' }} component={TelaoptionScreen} />
            <Stack.Screen name='TelaPickingScreen' options={{ title: 'TelaPickingScreen' }} component={TelaPickingScreen} />
            <Stack.Screen name='TelaPackingScreen' options={{ title: 'TelaPackingScreen' }} component={TelaPackingScreen} />
            <Stack.Screen name='CamionChoferScreen' options={{ title: 'CamionChoferScreen' }} component={CamionChoferScreen} />
            <Stack.Screen name='TelaReceiveScreen' options={{ title: 'TelaReceiveScreen' }} component={TelaReceiveScreen} />
            <Stack.Screen name='Seleccionartraslados' options={{ title: 'Seleccionartraslados' }} component={SeleccionarTrasladosScreen} />
            <Stack.Screen name='EstadoTrasladoScreen' options={{ title: 'EstadoTrasladoScreen' }} component={EstadoTrasladosScreen} />
            <Stack.Screen name='EstadotelaScreen' options={{ title: 'EstadotelaScreen' }} component={EstadotelaScreen} />
            <Stack.Screen name='RollosDespachoScreen' options={{ title: 'RollosDespachoScreen' }} component={RollosDespachoScreen} />
            <Stack.Screen name='ReduccionCajasScreen' options={{ title: 'ReduccionCajasScreen' }} component={ReduccionCajasScreen} />
            <Stack.Screen name='ReduccionCajasScreen2' options={{ title: 'ReduccionCajasScreen2' }} component={ReduccionCajasScreen2} />

            <Stack.Screen name='MenuDespachoPTScreen' options={{ title: 'MenuDespachoPTScreen' }} component={MenuDespachoPTScreen} />
            <Stack.Screen name='DespachoPTPickingScreen' options={{ title: 'DespachoPTPickingScreen' }} component={DespachoPTPickingScreen} />
            <Stack.Screen name='DespachoPTEstatusOP' options={{ title: 'DespachoPTEstatusOP' }} component={DespachoPTEstatusOP} />
            <Stack.Screen name='DespachoPTPackingCamionChofer' options={{ title: 'DespachoPTPackingCamionChofer' }} component={DespachoPTPackingCamionChofer} />
            <Stack.Screen name='DespachoPTOrdenesRecibir' options={{ title: 'DespachoPTOrdenesRecibir' }} component={DespachoPTOrdenesRecibir} />
            <Stack.Screen name='DespachoPTPacking' options={{ title: 'DespachoPTPacking' }} component={DespachoPTPacking} />
            <Stack.Screen name='SeleccionarDiariosEntradaScreen' options={{ title: 'SeleccionarDiariosEntradaScreen' }} component={SeleccionarDiariosEntradaScreen} />
            <Stack.Screen name='IngresarLineasDiarioEntrada' options={{ title: 'IngresarLineasDiarioEntrada' }} component={IngresarLineasDiarioEntrada} />
            <Stack.Screen name='SeleccionarDiarioTransferirScreen' options={{ title: 'SeleccionarDiarioTransferirScreen' }} component={SeleccionarDiarioTransferirScreen} />
            <Stack.Screen name='IngresarLineasDiarioTransferir' options={{ title: 'IngresarLineasDiarioTransferir' }} component={IngresarLineasDiarioTransferir} />
            <Stack.Screen name='DespachoPTRecibir' options={{ title: 'DespachoPTRecibir' }} component={DespachoPTRecibir} />
            <Stack.Screen name='DespachoPTAuditoria' options={{ title: 'DespachoPTAuditoria' }} component={DespachoPTAuditoria} />
            <Stack.Screen name='DespachoPTAuditoriaCajas' options={{ title: 'DespachoPTAuditoriaCajas' }} component={DespachoPTAuditoriaCajas} />
            <Stack.Screen name='DespachoPTAuditoriaCajasLineas' options={{ title: 'DespachoPTAuditoriaCajasLineas' }} component={DespachoPTAuditoriaCajasLineas} />
            <Stack.Screen name='DespachoPTConsultaOPDespachos' options={{ title: 'DespachoPTConsultaOPDespachos' }} component={DespachoPTConsultaOPDespachos} />
            <Stack.Screen name='DespachoPTConsultaOPDetalle' options={{ title: 'DespachoPTConsultaOPDetalle' }} component={DespachoPTConsultaOPDetalle} />

            {/* Busqeuda de rollos */}
            <Stack.Screen name='BusquedaRolloAXScreen' options={{ title: 'BusquedaRolloAXScreen' }} component={BusquedaRolloAXScreen} />
            {/* Liquidacion */}
            <Stack.Screen name='DespachoRecibidoLiquidacionScreen' options={{ title: 'DespachoRecibidoLiquidacionScreen' }} component={DespachoRecibidoLiquidacionScreen} />
            <Stack.Screen name='OrdenesLiquidacionScreen' options={{ title: 'OrdenesLiquidacionScreen' }} component={OrdenesLiquidacionScreen} />
            <Stack.Screen name='DestalleOrdenLiquidacionScreen' options={{ title: 'DestalleOrdenLiquidacionScreen' }} component={DestalleOrdenLiquidacionScreen} />


            {/*Recepcion ubicacion cajas */}
            <Stack.Screen name='RecepcionUbicacionCajasScreen' options={{ title: 'RecepcionUbicacionCajasScreen' }} component={RecepcionUbicacionCajasScreen} />

            {/*Declaracion de envio */}
            <Stack.Screen name='DeclaracionEnvioScreen' options={{ title: 'DeclaracionEnvioScreen' }} component={DeclaracionEnvioScreen} />
            {/*ControlCajaEtiquetasScreen */}
            <Stack.Screen name='ControlCajaEtiquetasScreen' options={{ title: 'ControlCajaEtiquetasScreen' }} component={ControlCajaEtiquetasScreen} />
            {/*Auditoria Cajas Denim */}
            <Stack.Screen name='AuditoriaCajaDenimScreen' options={{ title: 'AuditoriaCajaDenimScreen' }} component={AuditoriaCajaDenimScreen} />
            {/*Auditoria Interna de Cajas */}
            <Stack.Screen name='AuditoriaInternaScreen' options={{ title: 'AuditoriaInternaScreen' }} component={AuditoriaInternaScreen} />
            {/*ReciclajeCajasScreen */}
            <Stack.Screen name='ReciclajeCajasScreen' options={{ title: 'ReciclajeCajasScreen' }} component={ReciclajeCajasScreen} />
            <Stack.Screen name='EnviarReciclajeCajaScreen' options={{ title: 'EnviarReciclajeCajaScreen' }} component={EnviarReciclajeCajaScreen} />
            <Stack.Screen name='RecibirReciclajeCajasScreen' options={{ title: 'RecibirReciclajeCajasScreen' }} component={RecibirReciclajeCajasScreen} />

            {/* Devoluciones */}
            <Stack.Screen name='MenuDevoluciones' options={{ title: 'MenuDevoluciones' }} component={MenuDevoluciones} />
            <Stack.Screen name='RecibirPlantaDevoluciones' options={{ title: 'RecibirPlantaDevoluciones' }} component={RecibirPlantaDevoluciones} />
            <Stack.Screen name='RecibirPlantaDevolucionesDetalle' options={{ title: 'RecibirPlantaDevolucionesDetalle' }} component={RecibirPlantaDevolucionesDetalle} />
            <Stack.Screen name='AuditoriaDevolucionesScreen' options={{ title: 'AuditoriaDevolucionesScreen' }} component={AuditoriaDevolucionesScreen} />
            <Stack.Screen name='AuditoriaDevolucionDetalle' options={{ title: 'AuditoriaDevolucionDetalle' }} component={AuditoriaDevolucionDetalle} />
            <Stack.Screen name='AuditoriaDevolucion_Detalle' options={{ title: 'AuditoriaDevolucion_Detalle' }} component={AuditoriaDevolucion_Detalle} />
            <Stack.Screen name='AuditoriaDevolucionDefecto' options={{ title: 'AuditoriaDevolucionDefecto' }} component={AuditoriaDevolucionDefecto} />

            <Stack.Screen name='TrackingDevolucion' options={{ title: 'TrackingDevolucion' }} component={TrackingDevolucion} />
            <Stack.Screen name='EnviarDevolucion' options={{ title: 'EnviarDevolucion' }} component={EnviarDevolucion} />
            <Stack.Screen name='DevolucionesRecibirCD' options={{ title: 'DevolucionesRecibirCD' }} component={DevolucionesRecibirCD} />
            <Stack.Screen name='DevolucionRecibirCDDetalle' options={{ title: 'DevolucionRecibirCDDetalle' }} component={DevolucionRecibirCDDetalle} />
            <Stack.Screen name='MenuPrincipalDevolucion' options={{ title: 'MenuPrincipalDevolucion' }} component={MenuPrincipalDevolucion} />
            <Stack.Screen name='DevolucionesPrimera' options={{ title: 'DevolucionesPrimera' }} component={DevolucionesPrimera} />
            <Stack.Screen name='DevolucionprimeraDetalle' options={{ title: 'DevolucionprimeraDetalle' }} component={DevolucionprimeraDetalle} />
            <Stack.Screen name='ConsolidacionAuditoriaScreen' options={{ title: 'ConsolidacionAuditoriaScreen' }} component={ConsolidacionAuditoriaScreen} />
            {/* Caex */}
            <Stack.Screen name='CAEXCrearGuiaScreen' options={{ title: 'CAEXCrearGuiaScreen' }} component={CAEXCrearGuiaScreen} />
            <Stack.Screen name='ReimpresionEtiquetasCaex' options={{ title: 'ReimpresionEtiquetasCaex' }} component={ReimpresionEtiquetasCaex} />
            {/* Recepcion MB */}
            <Stack.Screen name='RecepcionMBScreen' options={{ title: 'RecepcionMBScreen' }} component={RecepcionMBScreen} />
            <Stack.Screen name='DespachosMB' options={{ title: 'DespachosMB' }} component={DespachosMB} />
            <Stack.Screen name='MenuMB' options={{ title: 'MenuMB' }} component={MenuMB} />
            <Stack.Screen name='MenuDespachoMB' options={{ title: 'MenuDespachoMB' }} component={MenuDespachoMB} />
            <Stack.Screen name='PackingMB' options={{ title: 'PackingMB' }} component={PackingMB} />
            <Stack.Screen name='PickingMB' options={{ title: 'PickingMB' }} component={PickingMB} />
            <Stack.Screen name='ReimpresionEtiquetasScreen' options={{ title: 'ReimpresionEtiquetasScreen' }} component={ReimpresionEtiquetasScreen} />


            {/* Gestio Serigrafia */}

            <Stack.Screen name='MenuGestionSerigrafiaScreen' options={{ title: 'MenuGestionSerigrafiaScreen' }} component={MenuGestionSerigrafiaScreen} />
            <Stack.Screen name='ConsultaPorBaseScreen' options={{ title: 'ConsultaPorBaseScreen' }} component={ConsultaPorBaseScreen} />
            <Stack.Screen name='MenuFlujoProcesoScreen' options={{ title: 'MenuFlujoProcesoScreen' }} component={MenuFlujoProcesoScreen} />
            <Stack.Screen name='ConsultaConsolidadoOpPorColorScreen' options={{ title: 'ConsultaConsolidadoOpPorColorScreen' }} component={ConsultaConsolidadoOpPorColorScreen} />
            <Stack.Screen name='ConsultaInicioPorOPsBaseScreen' options={{ title: 'ConsultaInicioPorOPsBaseScreen' }} component={ConsultaInicioPorOPsBaseScreen} />
            <Stack.Screen name='ConsultaTerminarOpsPorBaseScreen' options={{ title: 'ConsultaTerminarOpsPorBaseScreen' }} component={ConsultaTerminarOpsPorBaseScreen} />
            <Stack.Screen name='MenuTrasladoSCreen' options={{ title: 'MenuTrasladoSCreen' }} component={MenuTrasladoSCreen} />
            <Stack.Screen name='ConsultaCreacionTrasladosScreen' options={{ title: 'ConsultaCreacionTrasladosScreen' }} component={ConsultaCreacionTrasladosScreen} />
            <Stack.Screen name='CreacionDespachoPakingScreen' options={{ title: 'CreacionDespachoPakingScreen' }} component={CreacionDespachoPakingScreen} />
            <Stack.Screen name='CrearDiariosCreen' options={{ title: 'CrearDiariosCreen' }} component={CrearDiariosCreen} />
            <Stack.Screen name='DespachoEnviarTrasladoScreen' options={{ title: 'DespachoEnviarTrasladoScreen' }} component={DespachoEnviarTrasladoScreen} />
            <Stack.Screen name='DespachoRecibirTrasladoScreen' options={{ title: 'DespachoRecibirTrasladoScreen' }} component={DespachoRecibirTrasladoScreen} />
            <Stack.Screen name='EscorgerTrasladoParaRecibirScreen' options={{ title: 'EscorgerTrasladoParaRecibirScreen' }} component={EscorgerTrasladoParaRecibirScreen} />
            <Stack.Screen name='ConsultaTrasladoCreadosScreen' options={{ title: 'ConsultaTrasladoCreadosScreen' }} component={ConsultaTrasladoCreadosScreen} />

            {/* Menu Recepcion y Ubicacion */}
            <Stack.Screen name='MenuRecepcionYUbiacionScreen' options={{ title: 'MenuRecepcionYUbiacionScreen' }} component={MenuRecepcionYUbiacionScreen} />
            <Stack.Screen name='RecepcionTrasladosScreen' options={{ title: 'RecepcionTrasladosScreen' }} component={RecepcionTrasladosScreen} />
            <Stack.Screen name='DetalleRecibirTrasladoScreen' options={{ title: 'DetalleRecibirTrasladoScreen' }} component={DetalleRecibirTrasladoScreen} />

            {/* Modulo de Diseño para imprimir etiquetas */}
            <Stack.Screen name='DiseñoEtiquetasEImpresionModule' options={{ title: 'DiseñoEtiquetasEImpresionModule' }} component={DiseñoEtiquetasEImpresionModule} />
            <Stack.Screen name='DiseñoParaImprimirEtiquetasUbicacionScreen' options={{ title: 'DiseñoParaImprimirEtiquetasUbicacionScreen' }} component={DiseñoParaImprimirEtiquetasUbicacionScreen} />
            <Stack.Screen name='EtiquetaUnidadScreen' options={{ title: 'EtiquetaUnidadScreen' }} component={EtiquetaUnidadScreen} />

            {/* Flota de camiones */}
            <Stack.Screen name='FlotaInicioScreen' options={{ title: 'FlotaInicioScreen' }} component={FlotaInicioScreen} />
            <Stack.Screen name='FlotaCamionScreen' options={{ title: 'FlotaCamionScreen' }} component={FlotaCamionScreen} />
            <Stack.Screen name='FlotaMantenimientoScreen' options={{ title: 'FlotaMantenimientoScreen' }} component={FlotaMantenimientoScreen} />
            <Stack.Screen name='FlotaMantenimientoExitoScreen' options={{ title: 'FlotaMantenimientoExitoScreen', gestureEnabled: false }} component={FlotaMantenimientoExitoScreen} />
            <Stack.Screen name='FlotaChecklistScreen' options={{ title: 'FlotaChecklistScreen' }} component={FlotaChecklistScreen} />
            <Stack.Screen name='FlotaChecklistResultadoScreen' options={{ title: 'FlotaChecklistResultadoScreen', gestureEnabled: false }} component={FlotaChecklistResultadoScreen} />
            <Stack.Screen name='FlotaComprobanteScreen' options={{ title: 'FlotaComprobanteScreen' }} component={FlotaComprobanteScreen} />
            <Stack.Screen name='FlotaCombustibleScreen' options={{ title: 'FlotaCombustibleScreen' }} component={FlotaCombustibleScreen} />
            <Stack.Screen name='FlotaCombustibleExitoScreen' options={{ title: 'FlotaCombustibleExitoScreen', gestureEnabled: false }} component={FlotaCombustibleExitoScreen} />
            <Stack.Screen name='FlotaReportarFallaScreen' options={{ title: 'FlotaReportarFallaScreen' }} component={FlotaReportarFallaScreen} />

        </Stack.Navigator>
    )
}
