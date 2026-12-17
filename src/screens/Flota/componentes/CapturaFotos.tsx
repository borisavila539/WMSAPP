// Captura de fotos compartida (C26): comprobante del mantenimiento (1-5) y fallas del checklist (1-3).
// Camara con react-native-image-picker (launchCamera): trasera, max. 1600 px, calidad 0.7, sin guardar en la galeria.
// Miniaturas con quitar (pide confirmar) y visor a pantalla completa con "Repetir foto".
import React, { FC, useState } from 'react'
import { Image, Modal, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import Icon from 'react-native-vector-icons/FontAwesome5'
import { CameraOptions, launchCamera } from 'react-native-image-picker'
import { FotoLocal } from '../../../interfaces/Flota/FlotaInterface'
import { C, ModalConfirmar, est as comun } from './FlotaComun'

const OPCIONES_CAMARA: CameraOptions = {
    mediaType: 'photo',
    cameraType: 'back',
    maxWidth: 1600,
    maxHeight: 1600,
    quality: 0.7,
    saveToPhotos: false,
    includeBase64: false,
}

// El manifiesto declara CAMERA: Android exige concederlo en tiempo de ejecucion antes de abrir la camara
const pedirPermisoCamara = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true
    try {
        const ya = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA)
        if (ya) return true
        const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
            title: 'Permiso de cámara',
            message: 'WMS necesita la cámara para tomar la foto del comprobante o de la falla.',
            buttonPositive: 'Permitir',
            buttonNegative: 'No permitir',
        })
        return r === PermissionsAndroid.RESULTS.GRANTED
    } catch {
        return false
    }
}

// Abre la camara y devuelve la foto tomada (null si se cancelo); lanza Error con mensaje para el usuario
export const tomarFoto = async (): Promise<FotoLocal | null> => {
    const permiso = await pedirPermisoCamara()
    if (!permiso) throw new Error('Sin permiso de cámara. Actívelo en Ajustes > Aplicaciones > WMS > Permisos.')
    const r = await launchCamera(OPCIONES_CAMARA)
    if (r.didCancel) return null
    if (r.errorCode) {
        throw new Error(r.errorCode === 'camera_unavailable' ? 'Este equipo no tiene cámara disponible.' : (r.errorMessage ?? 'No se pudo abrir la cámara.'))
    }
    const a = r.assets?.[0]
    if (!a?.uri) return null
    return {
        uri: a.uri,
        type: a.type ?? 'image/jpeg',
        fileName: a.fileName ?? `foto_${Date.now()}.jpg`,
        fileSize: a.fileSize
    }
}

interface Props {
    fotos: FotoLocal[]
    onChange: (fotos: FotoLocal[]) => void
    max: number
    textoBoton: string        // boton grande cuando no hay fotos
    textoOtra?: string        // mosaico para agregar otra
    etiqueta?: (indice: number) => string
    onError?: (mensaje: string) => void
    deshabilitado?: boolean
}

export const CapturaFotos: FC<Props> = ({ fotos, onChange, max, textoBoton, textoOtra = 'Otra', etiqueta, onError, deshabilitado = false }) => {
    const [ocupado, setOcupado] = useState(false)
    const [quitar, setQuitar] = useState<number | null>(null)
    const [visor, setVisor] = useState<number | null>(null)

    const capturar = async (reemplazar: number | null) => {
        if (ocupado) return
        setOcupado(true)
        try {
            const foto = await tomarFoto()
            if (foto) {
                if (reemplazar !== null) onChange(fotos.map((f, i) => i === reemplazar ? foto : f))
                else if (fotos.length < max) onChange([...fotos, foto])
            }
        } catch (e: any) {
            onError?.(e?.message ?? 'No se pudo abrir la cámara.')
        }
        setOcupado(false)
    }

    if (fotos.length === 0) {
        return (
            <Pressable
                disabled={deshabilitado || ocupado}
                onPress={() => capturar(null)}
                style={({ pressed }) => [est.camara, pressed && { backgroundColor: C.infoFondo }]}
            >
                <Icon name='camera' size={34} color={C.acento} />
                <Text style={est.camaraTexto}>{ocupado ? 'Abriendo cámara...' : textoBoton}</Text>
            </Pressable>
        )
    }

    return (
        <View>
            <View style={est.grilla}>
                {fotos.map((f, i) => (
                    <View key={`${f.uri}_${i}`} style={est.celda}>
                        <Pressable onPress={() => setVisor(i)} style={est.foto}>
                            <Image source={{ uri: f.uri }} style={est.imagen} resizeMode='cover' />
                            <Text style={est.numero}>{etiqueta ? etiqueta(i) : `${i + 1}`}</Text>
                        </Pressable>
                        {!deshabilitado &&
                            <Pressable hitSlop={8} onPress={() => setQuitar(i)} style={est.quitar}>
                                <Icon name='times' size={14} color='#FFFFFF' />
                            </Pressable>
                        }
                    </View>
                ))}
                {fotos.length < max && !deshabilitado &&
                    <View style={est.celda}>
                        <Pressable disabled={ocupado} onPress={() => capturar(null)} style={({ pressed }) => [est.foto, est.nueva, pressed && { backgroundColor: C.infoFondo }]}>
                            <Icon name='camera' size={24} color={C.acento} />
                            <Text style={est.nuevaTexto}>{ocupado ? '...' : textoOtra}</Text>
                        </Pressable>
                    </View>
                }
            </View>

            <ModalConfirmar
                visible={quitar !== null}
                titulo={`¿Quitar la foto ${(quitar ?? 0) + 1}?`}
                texto='La foto se borra de este registro.'
                onCerrar={() => setQuitar(null)}
                botones={[
                    { texto: 'Quitar foto', tipo: 'peligro', onPress: () => { onChange(fotos.filter((_, i) => i !== quitar)); setQuitar(null) } },
                    { texto: 'Cancelar', tipo: 'secundario', onPress: () => setQuitar(null) },
                ]}
            />

            <Modal visible={visor !== null} transparent={false} animationType='fade' onRequestClose={() => setVisor(null)}>
                <View style={est.visor}>
                    {visor !== null && fotos[visor] &&
                        <Image source={{ uri: fotos[visor].uri }} style={{ flex: 1 }} resizeMode='contain' />
                    }
                    <View style={comun.barraAcciones}>
                        {!deshabilitado &&
                            <Pressable
                                style={[comun.boton, comun.botonSecundario]}
                                onPress={() => { const i = visor; setVisor(null); setTimeout(() => capturar(i), 250) }}
                            >
                                <Icon name='redo' size={14} color={C.texto} />
                                <Text style={[comun.botonSecundarioTexto, { marginLeft: 8 }]}>Repetir foto</Text>
                            </Pressable>
                        }
                        <Pressable style={[comun.boton, comun.botonPrimario]} onPress={() => setVisor(null)}>
                            <Text style={comun.botonPrimarioTexto}>Listo</Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const est = StyleSheet.create({
    camara: {
        minHeight: 120, borderWidth: 2, borderStyle: 'dashed', borderColor: C.acento, borderRadius: 14,
        backgroundColor: C.superficie, alignItems: 'center', justifyContent: 'center', marginTop: 10, padding: 12
    },
    camaraTexto: { color: C.acento, fontWeight: '800', fontSize: 16, marginTop: 8, textAlign: 'center' },
    grilla: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginHorizontal: -4 },
    celda: { width: '33.33%', padding: 4 },
    foto: {
        height: 104, borderRadius: 10, overflow: 'hidden', backgroundColor: C.pista,
        borderWidth: 1, borderColor: C.borde, alignItems: 'center', justifyContent: 'center'
    },
    imagen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    numero: {
        position: 'absolute', left: 4, bottom: 4, backgroundColor: '#000000AA', color: '#FFFFFF',
        fontSize: 11, fontWeight: '700', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1
    },
    quitar: {
        position: 'absolute', top: 0, right: 0, width: 28, height: 28, borderRadius: 14,
        backgroundColor: C.error, alignItems: 'center', justifyContent: 'center'
    },
    nueva: { borderStyle: 'dashed', borderColor: C.acento, backgroundColor: C.superficie },
    nuevaTexto: { color: C.acento, fontWeight: '700', marginTop: 4, textAlign: 'center' },
    visor: { flex: 1, backgroundColor: '#000000' },
})
