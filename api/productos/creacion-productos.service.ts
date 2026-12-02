// @ts-nocheck
import { supabase } from '../lib/supabase/client'
import type { ServiceResult } from '../../src/shared/types/base'

export type SubgrupoCatalogo = { codigo: string; descripcion: string }
export type GrupoCatalogo = { codigo: string; descripcion: string; subgrupos: SubgrupoCatalogo[] }
export type CatalogoCreacion = { prefijos: string[]; grupos: GrupoCatalogo[] }

export type NuevoProductoInput = {
  usuarioId:              string
  sku:                    string
  nombre:                 string
  codigoBarra:            string
  codigoBarraAlternativo: string | null
  prefijo:                string
  marca:                  string | null
  descripcionAdicional:   string | null
  codigoGrupo:            string
  descripcionGrupo:       string
  codigoSubgrupo:         string
  descripcionSubgrupo:    string
  altoCm:                 number
  anchoCm:                number
  largoCm:                number
  pesoKg:                 number
}

const ROLES_CREACION = ['admin', 'supervisor']

async function todosLosProductos() {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from('productos')
      .select('prefijo, codigo_grupo, descripcion_grupo, codigo_subgrupo, descripcion_subgrupo')
      .range(desde, desde + 999)
    if (error) return { error }
    filas.push(...(data ?? []))
    if (!data || data.length < 1000) return { data: filas }
  }
}

export const creacionProductosService = {

  // Prefijos, grupos y subgrupos que ya existen en el catálogo, para que el formulario los ofrezca como opciones
  async obtenerCatalogo(): Promise<ServiceResult<CatalogoCreacion>> {
    const { data, error } = await todosLosProductos()
    if (error) return { ok: false, error: { code: 'DB_ERROR', message: error.message } }

    const prefijos = [...new Set(data.map((p) => p.prefijo).filter(Boolean))].sort()
    const grupos = new Map<string, GrupoCatalogo>()
    for (const p of data) {
      if (!p.codigo_grupo) continue
      if (!grupos.has(p.codigo_grupo)) {
        grupos.set(p.codigo_grupo, { codigo: p.codigo_grupo, descripcion: p.descripcion_grupo ?? p.codigo_grupo, subgrupos: [] })
      }
      const g = grupos.get(p.codigo_grupo)
      if (p.codigo_subgrupo && !g.subgrupos.some((s) => s.codigo === p.codigo_subgrupo)) {
        g.subgrupos.push({ codigo: p.codigo_subgrupo, descripcion: p.descripcion_subgrupo ?? p.codigo_subgrupo })
      }
    }
    const lista = [...grupos.values()]
      .map((g) => ({ ...g, subgrupos: g.subgrupos.sort((a, b) => a.descripcion.localeCompare(b.descripcion)) }))
      .sort((a, b) => a.descripcion.localeCompare(b.descripcion))

    return { ok: true, data: { prefijos, grupos: lista } }
  },

  async crearProducto(input: NuevoProductoInput): Promise<ServiceResult<{ id: string; sku: string }>> {
    const { data: usuario } = await supabase.from('usuarios').select('rol').eq('id', input.usuarioId).single()
    if (!ROLES_CREACION.includes(usuario?.rol)) {
      return { ok: false, error: { code: 'UNAUTHORIZED', message: 'Solo administrador o supervisor pueden crear productos' } }
    }

    const sku = input.sku.trim().toUpperCase()
    const codigos = [input.codigoBarra, input.codigoBarraAlternativo].filter(Boolean)

    const { data: mismoSku } = await supabase.from('productos').select('id').eq('sku', sku).maybeSingle()
    if (mismoSku) {
      return { ok: false, error: { code: 'CONFLICT_SKU', message: `Ya existe un producto con el SKU ${sku}`, field: 'sku' } }
    }

    const lista = codigos.map((c) => `"${c}"`).join(',')
    const { data: mismoCodigo } = await supabase
      .from('productos')
      .select('sku')
      .or(`codigo_barra.in.(${lista}),codigo_barra_alternativo.in.(${lista})`)
      .limit(1)
    if (mismoCodigo?.length) {
      return { ok: false, error: { code: 'CONFLICT_CODIGO_BARRA', message: `El código de barra ya está asignado al producto ${mismoCodigo[0].sku}`, field: 'codigoBarra' } }
    }

    const { data, error } = await supabase
      .from('productos')
      .insert({
        sku,
        nombre:                   input.nombre.trim(),
        codigo_barra:             input.codigoBarra,
        codigo_barra_alternativo: input.codigoBarraAlternativo,
        prefijo:                  input.prefijo.trim().toUpperCase(),
        marca:                    input.marca,
        desc_2:                   input.descripcionAdicional,
        codigo_grupo:             input.codigoGrupo,
        descripcion_grupo:        input.descripcionGrupo,
        codigo_subgrupo:          input.codigoSubgrupo,
        descripcion_subgrupo:     input.descripcionSubgrupo,
        alto_cm:                  input.altoCm,
        ancho_cm:                 input.anchoCm,
        largo_cm:                 input.largoCm,
        peso_kg:                  input.pesoKg,
        activo:                   true,
      })
      .select('id, sku')
      .single()
    if (error || !data) return { ok: false, error: { code: 'DB_ERROR', message: error?.message ?? 'No se pudo crear el producto' } }

    await supabase.from('movimientos').insert({
      tipo:        'creacion_producto',
      usuario_id:  input.usuarioId,
      producto_id: data.id,
      detalle:     { sku: data.sku, nombre: input.nombre.trim() },
    })

    return { ok: true, data }
  },
}
