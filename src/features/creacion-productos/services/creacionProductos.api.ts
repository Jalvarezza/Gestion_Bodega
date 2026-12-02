import { apiClient } from '../../../shared/utils/apiClient'
import type { CatalogoCreacion, GrupoCatalogo, NuevoProductoInput, SubgrupoCatalogo } from '../../../../api/productos/creacion-productos.service'

export type { CatalogoCreacion, GrupoCatalogo, NuevoProductoInput, SubgrupoCatalogo }

export const creacionProductosApi = {
  obtenerCatalogo: () => apiClient.get<CatalogoCreacion>('/productos?catalogo=creacion'),
  crear:           (body: NuevoProductoInput) => apiClient.post<{ id: string; sku: string }>('/productos', body),
}
