// @ts-nocheck
import type { NextApiRequest, NextApiResponse } from 'next'
import { productosService } from './productos.service'
import type { ProductoConUbicacion } from './productos.service'
import { creacionProductosService } from './creacion-productos.service'
import { z } from 'zod'

const texto = (max: number) => z.string().trim().min(1).max(max)
const opcional = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null))
const codigo = z.string().trim().regex(/^[0-9A-Za-z-]{4,32}$/, 'Código de barra inválido')
const medida = z.number().positive().max(10000)

const nuevoProductoSchema = z.object({
  usuarioId:              z.string().uuid(),
  sku:                    z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9/._-]{1,39}$/, 'SKU inválido'),
  nombre:                 texto(200),
  codigoBarra:            codigo,
  codigoBarraAlternativo: codigo.nullable().optional().or(z.literal('').transform(() => null)).transform((v) => v ?? null),
  prefijo:                texto(20),
  marca:                  opcional(60),
  descripcionAdicional:   opcional(200),
  codigoGrupo:            texto(40),
  descripcionGrupo:       texto(80),
  codigoSubgrupo:         texto(40),
  descripcionSubgrupo:    texto(80),
  altoCm:                 medida,
  anchoCm:                medida,
  largoCm:                medida,
  pesoKg:                 medida,
})

const STATUS_CREACION: Record<string, number> = {
  UNAUTHORIZED: 403, CONFLICT_SKU: 409, CONFLICT_CODIGO_BARRA: 409, DB_ERROR: 500,
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    const parsed = nuevoProductoSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: issue?.message ?? 'Datos inválidos', field: String(issue?.path?.[0] ?? '') } })
    }
    const result = await creacionProductosService.crearProducto(parsed.data)
    if (!result.ok) return res.status(STATUS_CREACION[result.error.code] ?? 400).json({ error: result.error })
    return res.status(201).json(result.data)
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' })
  }

  if (req.query.catalogo === 'creacion') {
    const result = await creacionProductosService.obtenerCatalogo()
    if (!result.ok) return res.status(500).json({ error: result.error })
    return res.status(200).json(result.data)
  }

  const { id, sku, codigoBarra, q, ubicaciones } = req.query

  if (typeof id === 'string' && ubicaciones === 'true') {
    const result = await productosService.obtenerUbicaciones(id)
    if (!result.ok) return res.status(500).json({ error: result.error })
    return res.status(200).json(result.data)
  }

  if (typeof id === 'string') {
    const result = await productosService.obtenerProducto(id)
    if (!result.ok) return res.status(404).json({ error: result.error })
    return res.status(200).json(result.data)
  }

  if (typeof sku === 'string') {
    const result = await productosService.buscarPorSku(sku)
    if (!result.ok) return res.status(404).json({ error: result.error })
    return res.status(200).json(result.data)
  }

  if (typeof codigoBarra === 'string') {
    const result = await productosService.buscarPorCodigoBarra(codigoBarra)
    if (!result.ok) return res.status(404).json({ error: result.error })
    return res.status(200).json(result.data)
  }

  if (typeof q === 'string' && q.length >= 2) {
    const result = await productosService.buscarPorTexto(q)
    if (!result.ok) return res.status(500).json({ error: result.error })
    return res.status(200).json(result.data as ProductoConUbicacion[])
  }

  const result = await productosService.listarProductos()
  if (!result.ok) return res.status(500).json({ error: result.error })
  return res.status(200).json(result.data)
}
