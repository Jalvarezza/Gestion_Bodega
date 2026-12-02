import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiResponseError } from '../../../shared/utils/apiClient'
import { SubtituloModulo } from '../../../shared/components/SubtituloModulo'
import { useCatalogoCreacion, useCrearProducto } from '../hooks/useCreacionProductos'

type Formulario = {
  sku: string; codigoBarra: string; codigoBarraAlternativo: string; nombre: string
  prefijo: string; marca: string; descripcionAdicional: string
  codigoGrupo: string; codigoSubgrupo: string
  altoCm: string; anchoCm: string; largoCm: string; pesoKg: string
}

const VACIO: Formulario = {
  sku: '', codigoBarra: '', codigoBarraAlternativo: '', nombre: '',
  prefijo: '', marca: '', descripcionAdicional: '',
  codigoGrupo: '', codigoSubgrupo: '',
  altoCm: '', anchoCm: '', largoCm: '', pesoKg: '',
}

type Campo = keyof Formulario
type Errores = Partial<Record<Campo, string>>

const MEDIDAS: { campo: Campo; label: string; unidad: string }[] = [
  { campo: 'altoCm',  label: 'Alto',  unidad: 'cm' },
  { campo: 'anchoCm', label: 'Ancho', unidad: 'cm' },
  { campo: 'largoCm', label: 'Largo', unidad: 'cm' },
  { campo: 'pesoKg',  label: 'Peso',  unidad: 'kg' },
]

const aNumero = (v: string) => Number(v.replace(',', '.'))

function validar(f: Formulario, prefijoOtro: boolean): Errores {
  const e: Errores = {}
  if (!/^[A-Za-z0-9][A-Za-z0-9/._-]{1,39}$/.test(f.sku.trim())) e.sku = 'Ingresa un SKU válido (letras, números, - / . _)'
  if (!/^[0-9A-Za-z-]{4,32}$/.test(f.codigoBarra.trim())) e.codigoBarra = 'Ingresa el código EAN / UPC'
  if (f.codigoBarraAlternativo.trim() && !/^[0-9A-Za-z-]{4,32}$/.test(f.codigoBarraAlternativo.trim())) e.codigoBarraAlternativo = 'Código alternativo inválido'
  if (f.codigoBarraAlternativo.trim() && f.codigoBarraAlternativo.trim() === f.codigoBarra.trim()) e.codigoBarraAlternativo = 'Debe ser distinto al código principal'
  if (!f.nombre.trim()) e.nombre = 'Ingresa el nombre del producto'
  if (!f.prefijo.trim()) e.prefijo = prefijoOtro ? 'Escribe el nuevo prefijo' : 'Selecciona un prefijo'
  if (!f.codigoGrupo) e.codigoGrupo = 'Selecciona el grupo'
  if (!f.codigoSubgrupo) e.codigoSubgrupo = 'Selecciona el subgrupo'
  for (const { campo } of MEDIDAS) {
    const n = aNumero(f[campo])
    if (!f[campo].trim() || !Number.isFinite(n) || n <= 0) e[campo] = 'Mayor a 0'
  }
  return e
}

export function CreacionProductoPage() {
  const navigate  = useNavigate()
  const usuarioId = localStorage.getItem('user_id') ?? ''
  const { data: catalogo, isLoading, isError } = useCatalogoCreacion()
  const crear = useCrearProducto()

  const [f, setF]                     = useState<Formulario>(VACIO)
  const [prefijoOtro, setPrefijoOtro] = useState(false)
  const [errores, setErrores]         = useState<Errores>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [creado, setCreado]           = useState<string | null>(null)

  const grupo = useMemo(() => catalogo?.grupos.find((g) => g.codigo === f.codigoGrupo) ?? null, [catalogo, f.codigoGrupo])
  const subgrupo = grupo?.subgrupos.find((s) => s.codigo === f.codigoSubgrupo) ?? null

  function set<K extends Campo>(campo: K, valor: string) {
    setF((prev) => ({ ...prev, [campo]: valor, ...(campo === 'codigoGrupo' ? { codigoSubgrupo: '' } : {}) }))
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: undefined }))
    setCreado(null)
  }

  async function guardar() {
    setErrorGeneral(null)
    const e = validar(f, prefijoOtro)
    setErrores(e)
    if (Object.keys(e).length) return
    try {
      const r = await crear.mutateAsync({
        usuarioId,
        sku:                    f.sku.trim(),
        nombre:                 f.nombre.trim(),
        codigoBarra:            f.codigoBarra.trim(),
        codigoBarraAlternativo: f.codigoBarraAlternativo.trim() || null,
        prefijo:                f.prefijo.trim(),
        marca:                  f.marca.trim() || null,
        descripcionAdicional:   f.descripcionAdicional.trim() || null,
        codigoGrupo:            grupo!.codigo,
        descripcionGrupo:       grupo!.descripcion,
        codigoSubgrupo:         subgrupo!.codigo,
        descripcionSubgrupo:    subgrupo!.descripcion,
        altoCm:                 aNumero(f.altoCm),
        anchoCm:                aNumero(f.anchoCm),
        largoCm:                aNumero(f.largoCm),
        pesoKg:                 aNumero(f.pesoKg),
      })
      setCreado(r.sku)
      setF(VACIO)
      setPrefijoOtro(false)
      setErrores({})
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      if (err instanceof ApiResponseError && err.field && err.field in VACIO) {
        setErrores((prev) => ({ ...prev, [err.field as Campo]: err.message }))
      } else {
        setErrorGeneral(err instanceof ApiResponseError ? err.message : 'No se pudo crear el producto')
      }
    }
  }

  const input = (campo: Campo, placeholder: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      className={`cp-input ${errores[campo] ? 'cp-input--error' : ''}`}
      value={f[campo]}
      placeholder={placeholder}
      onChange={(e) => set(campo, e.target.value)}
      autoComplete="off"
      {...extra}
    />
  )
  const label = (texto: string, requerido = true) => (
    <span className="cp-label">{texto}{requerido && <span className="cp-requerido" aria-hidden="true">*</span>}</span>
  )
  const error = (campo: Campo) => errores[campo] && <span className="cp-error">{errores[campo]}</span>

  return (
    <div className="cp-page">
      <div className="cp-encabezado">
        <button className="cp-volver" onClick={() => navigate('/productos')}>‹ Volver</button>
        <div className="notas-encabezado cp-titulos">
          <h1 className="notas-titulo">Nuevo Producto</h1>
          <SubtituloModulo modulo="creacionProductos" />
        </div>
      </div>

      {creado && (
        <div className="cp-exito">
          Producto <b>{creado}</b> creado correctamente. Ya aparece en Búsqueda con stock 0; el stock se agrega al ingresar lotes.
        </div>
      )}
      {isLoading && <p className="cargando">Cargando catálogo…</p>}
      {isError && <p className="error">No se pudieron cargar los prefijos y grupos del catálogo</p>}

      <section className="cp-seccion">
        <h2 className="cp-seccion-titulo">Identificación</h2>
        <div className="cp-grid">
          <label className="cp-campo">
            {label('SKU')}
            {input('sku', 'Ej: PLLED-RS-12C', { style: { textTransform: 'uppercase' }, maxLength: 40 })}
            {error('sku')}
          </label>
          <label className="cp-campo">
            {label('Código de barra')}
            {input('codigoBarra', 'EAN / UPC', { inputMode: 'numeric', maxLength: 32 })}
            {error('codigoBarra')}
          </label>
          <label className="cp-campo cp-campo--ancho">
            {label('Nombre del producto')}
            {input('nombre', 'Nombre descriptivo completo', { maxLength: 200 })}
            {error('nombre')}
          </label>
          <div className="cp-campo cp-campo--ancho">
            {label('Prefijo')}
            <div className="cp-chips" role="radiogroup" aria-label="Prefijo">
              {(catalogo?.prefijos ?? []).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={!prefijoOtro && f.prefijo === p}
                  className={`cp-chip ${!prefijoOtro && f.prefijo === p ? 'cp-chip--activo' : ''}`}
                  onClick={() => { setPrefijoOtro(false); set('prefijo', p) }}>
                  {p}
                </button>
              ))}
              <button type="button" role="radio" aria-checked={prefijoOtro}
                className={`cp-chip cp-chip--otro ${prefijoOtro ? 'cp-chip--activo' : ''}`}
                onClick={() => { setPrefijoOtro(true); set('prefijo', '') }}>
                + Otro
              </button>
            </div>
            {prefijoOtro && input('prefijo', 'Nuevo prefijo (ej: LED E14)', { maxLength: 20, autoFocus: true, style: { textTransform: 'uppercase', marginTop: 10 } })}
            {error('prefijo')}
          </div>
        </div>
      </section>

      <section className="cp-seccion">
        <h2 className="cp-seccion-titulo">Clasificación</h2>
        <div className="cp-grid">
          <label className="cp-campo">
            {label('Grupo')}
            <select className={`cp-input ${errores.codigoGrupo ? 'cp-input--error' : ''}`} value={f.codigoGrupo} onChange={(e) => set('codigoGrupo', e.target.value)}>
              <option value="">Selecciona un grupo</option>
              {(catalogo?.grupos ?? []).map((g) => <option key={g.codigo} value={g.codigo}>{g.descripcion} ({g.codigo})</option>)}
            </select>
            {error('codigoGrupo')}
          </label>
          <label className="cp-campo">
            {label('Subgrupo')}
            <select className={`cp-input ${errores.codigoSubgrupo ? 'cp-input--error' : ''}`} value={f.codigoSubgrupo} disabled={!grupo} onChange={(e) => set('codigoSubgrupo', e.target.value)}>
              <option value="">{grupo ? 'Selecciona un subgrupo' : 'Primero elige el grupo'}</option>
              {(grupo?.subgrupos ?? []).map((s) => <option key={s.codigo} value={s.codigo}>{s.descripcion} ({s.codigo})</option>)}
            </select>
            {error('codigoSubgrupo')}
          </label>
          <label className="cp-campo">
            {label('Marca', false)}
            {input('marca', 'Ej: Halux', { maxLength: 60 })}
          </label>
          <label className="cp-campo">
            {label('Código de barra alternativo', false)}
            {input('codigoBarraAlternativo', 'Segundo EAN / UPC, si tiene', { inputMode: 'numeric', maxLength: 32 })}
            {error('codigoBarraAlternativo')}
          </label>
          <label className="cp-campo cp-campo--ancho">
            {label('Descripción adicional', false)}
            {input('descripcionAdicional', 'Detalle comercial o código interno', { maxLength: 200 })}
          </label>
        </div>
      </section>

      <section className="cp-seccion">
        <h2 className="cp-seccion-titulo">Dimensiones de la caja</h2>
        <p className="cp-ayuda">Se usan en el cubicaje para calcular cuántas cajas caben en una posición de rack (100 × 100 × 120 cm).</p>
        <div className="cp-grid cp-grid--4">
          {MEDIDAS.map(({ campo, label: l, unidad }) => (
            <label key={campo} className="cp-campo">
              {label(l)}
              <div className="cp-medida">
                {input(campo, '0', { inputMode: 'decimal' })}
                <span className="cp-unidad">{unidad}</span>
              </div>
              {error(campo)}
            </label>
          ))}
        </div>
      </section>

      {errorGeneral && <p className="cp-error-general">{errorGeneral}</p>}

      <div className="cp-acciones">
        <button className="btn-secundario" onClick={() => { setF(VACIO); setErrores({}); setPrefijoOtro(false); setErrorGeneral(null) }}>Limpiar</button>
        <button className="btn-primario cp-guardar" disabled={crear.isPending || isLoading} onClick={() => void guardar()}>
          {crear.isPending ? 'Guardando…' : 'Crear producto'}
        </button>
      </div>
    </div>
  )
}
