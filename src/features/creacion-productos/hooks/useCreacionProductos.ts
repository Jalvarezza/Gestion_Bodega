import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { creacionProductosApi } from '../services/creacionProductos.api'

export function useCatalogoCreacion() {
  return useQuery({
    queryKey:  ['productos', 'catalogo-creacion'],
    queryFn:   creacionProductosApi.obtenerCatalogo,
    staleTime: 5 * 60_000,
  })
}

export function useCrearProducto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: creacionProductosApi.crear,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['productos'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
