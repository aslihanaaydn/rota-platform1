import { type FormEvent, useEffect, useMemo, useState } from 'react'
import {
  Bell,
  BriefcaseBusiness,
  Building2,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  LockKeyhole,
  MapPin,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  Workflow,
  X,
  XCircle,
} from 'lucide-react'
import './App.css'

type AuthSession = { accessToken: string; user: { id: string; email: string; role: string; region?: string; personnelId?: string } }
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3100/api'

function LoginScreen({ onLogin }: { onLogin: (session: AuthSession) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setIsSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const result = await response.json() as AuthSession | { message?: string }
      if (!response.ok || !('accessToken' in result)) throw new Error('message' in result ? result.message ?? 'Giriş yapılamadı.' : 'Giriş yapılamadı.')
      sessionStorage.setItem('rotatakip:session', JSON.stringify(result)); onLogin(result)
    } catch (loginError) { setError(loginError instanceof Error ? loginError.message : 'Giriş yapılamadı.') } finally { setIsSubmitting(false) }
  }
  return <main className="login-page"><section className="login-hero"><div className="login-brand"><img src="/rota-takip-logo.png" alt="RotaTakip" /></div><p>Saha operasyonlarını güvenle planla, takip et ve yönet.</p><span className="login-hero-note">İş emirleri · ekipler · araçlar · sahalar</span></section><section className="login-card-wrap"><form className="login-card" onSubmit={handleSubmit}><div><span className="eyebrow">ROTA TAKİP</span><h1>Hoş geldin</h1><p>Operasyon paneline erişmek için giriş yap.</p></div><label className="field"><span>E-posta</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label><label className="field"><span>Parola</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required /></label>{error && <p className="login-error" role="alert">{error}</p>}<button className="primary-button login-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Giriş yapılıyor…' : 'Giriş yap'}</button></form></section></main>
}

type WorkStatus = 'waiting' | 'active' | 'paused' | 'approval' | 'rejected'

type WorkOrder = {
  id: string
  code: string
  title: string
  operator: string
  location: string
  status: WorkStatus
  personnel: string
  createdAt: string
  region?: TurkeyRegion
  apiStatus?: string
}

type ApiWorkOrder = {
  id: string
  code: string
  title: string
  operator: string
  region: string
  province: string
  address: string
  status: string
  currentPersonnelId?: string
  assignments?: Array<{ personnelId: string }>
  createdAt: string
}

type ChatEmbedResponse = {
  url: string
  expiresAt: string
}

const apiStatusToUiStatus: Record<string, WorkStatus> = {
  pending: 'waiting',
  accepted: 'active',
  en_route: 'active',
  on_site: 'active',
  paused: 'active',
  completed_pending_approval: 'approval',
  completed: 'paused',
  cancelled: 'rejected',
}

const operatorLabels: Record<string, string> = {
  turkcell_mobile: 'Turkcell Mobil',
  vodafone_mobile: 'Vodafone Mobil',
  turkcell_fixed: 'Turkcell Sabit',
  vodafone_fixed: 'Vodafone Sabit',
}

function toUiWorkOrder(workOrder: ApiWorkOrder): WorkOrder {
  const lastPersonnelId = workOrder.assignments?.at(-1)?.personnelId
  const personnelId = workOrder.currentPersonnelId ?? lastPersonnelId
  const personnelName = personnelId === 'bootstrap_personnel' ? 'Personel' : personnelId
  return {
    id: workOrder.id,
    code: workOrder.code,
    title: workOrder.title,
    operator: operatorLabels[workOrder.operator] ?? workOrder.operator,
    location: workOrder.address || workOrder.province,
    status: apiStatusToUiStatus[workOrder.status] ?? 'waiting',
    personnel: personnelName ?? (workOrder.status === 'pending' ? 'Atama bekliyor' : 'Personel ataması yapılmadı'),
    createdAt: new Date(workOrder.createdAt).toLocaleString('tr-TR'),
    region: turkeyRegions.includes(workOrder.region as TurkeyRegion) ? workOrder.region as TurkeyRegion : undefined,
    apiStatus: workOrder.status,
  }
}

function WorkOrderChatDialog({
  workOrder,
  accessToken,
  onClose,
}: {
  workOrder: WorkOrder
  accessToken: string
  onClose: () => void
}) {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [onClose])

  useEffect(() => {
    const controller = new AbortController()

    const loadEmbed = async () => {
      setIsLoading(true)
      setError(null)
      setEmbedUrl(null)

      try {
        const response = await fetch(`${API_URL}/work-orders/${workOrder.id}/chat/embed`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: controller.signal,
        })
        const result = await response.json().catch(() => null) as ChatEmbedResponse | { message?: string | string[] } | null

        if (!response.ok || !result || !('url' in result)) {
          const responseMessage = result && 'message' in result ? result.message : null
          const message = Array.isArray(responseMessage) ? responseMessage.join(' ') : responseMessage
          if (response.status === 409) throw new Error('Sohbet grubu hazırlanıyor. Birkaç saniye sonra yeniden deneyin.')
          if (response.status === 403) throw new Error('Bu işin sohbetini görüntüleme yetkiniz bulunmuyor.')
          throw new Error(message || 'İş sohbeti yüklenemedi.')
        }

        setEmbedUrl(result.url)
      } catch (loadError) {
        if (controller.signal.aborted) return
        setError(loadError instanceof Error ? loadError.message : 'İş sohbeti yüklenemedi.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    void loadEmbed()
    return () => controller.abort()
  }, [accessToken, reloadKey, workOrder.id])

  return (
    <div className="modal-backdrop chat-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="chat-dialog" role="dialog" aria-modal="true" aria-labelledby="work-chat-title">
        <header className="chat-dialog-header">
          <div className="chat-dialog-heading">
            <span className="chat-dialog-icon"><MessageSquareText size={21} /></span>
            <div>
              <span>{workOrder.code}</span>
              <h2 id="work-chat-title">{workOrder.title}</h2>
              <p>{workOrder.location} · {workOrder.operator}</p>
            </div>
          </div>
          <div className="chat-dialog-actions">
            <span className="chat-readonly"><LockKeyhole size={15} /> Salt okunur</span>
            <button className="icon-button" type="button" aria-label="Sohbet bağlantısını yenile" title="Sohbeti yenile" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)}>
              <RefreshCw size={18} />
            </button>
            <button className="icon-button" type="button" aria-label="Pencereyi kapat" title="Kapat" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="chat-dialog-body">
          {isLoading && <div className="chat-dialog-state" role="status"><RefreshCw className="spin" size={28} /><strong>İş sohbeti açılıyor</strong><span>Güvenli bağlantı hazırlanıyor.</span></div>}
          {!isLoading && error && <div className="chat-dialog-state chat-dialog-error" role="alert"><XCircle size={30} /><strong>Sohbet açılamadı</strong><span>{error}</span><button className="secondary-button" type="button" onClick={() => setReloadKey((current) => current + 1)}><RefreshCw size={17} /> Yeniden dene</button></div>}
          {!isLoading && embedUrl && <iframe className="work-chat-frame" src={embedUrl} title={`${workOrder.code} iş emri sohbeti`} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" />}
        </div>
      </section>
    </div>
  )
}

type TurkeyRegion = 'Marmara' | 'Ege' | 'Akdeniz' | 'İç Anadolu' | 'Karadeniz' | 'Doğu Anadolu' | 'Güneydoğu Anadolu'

const statusLabels: Record<WorkStatus, string> = {
  waiting: 'Bekliyor',
  active: 'Sahada',
  paused: 'Ara verildi',
  approval: 'Onay bekliyor',
  rejected: 'Onaylanmadı',
}

type PersonnelRecord = { id: string; name: string; region: string; status: string }
type ApiPersonnel = { id: string; fullName: string; region: string; availabilityStatus: string }
type VehicleRecord = { id: string; plate: string; model: string; status: string; currentWorkOrderId?: string }
type ApiVehicle = { id: string; plate: string; model: string; status: string; currentWorkOrderId?: string }
type SiteRecord = { id: string; name: string; location: string; status: string }
type OutboxStatus = 'pending' | 'processing' | 'completed' | 'failed'
type OutboxEvent = {
  id: string
  type:
    | 'work_order_created'
    | 'work_order_claimed'
    | 'work_order_updated'
    | 'work_order_reapproval_responded'
    | 'work_order_status_changed'
  status: OutboxStatus
  attempts: number
  lastError: string | null
  availableAt: string
  processedAt: string | null
  createdAt: string
  updatedAt: string
  workOrder: { id: string; code: string; title: string }
}
type OutboxResponse = {
  summary: Record<OutboxStatus, number> & { total: number }
  items: OutboxEvent[]
}

const navItems = [
  { label: 'Genel Bakış', icon: LayoutDashboard, active: true },
  { label: 'Bekleyen İşler', icon: Clock3, badge: '0' },
  { label: 'Aktif İşler', icon: BriefcaseBusiness, badge: '0' },
  { label: 'Personel', icon: Users },
  { label: 'Araçlar', icon: CarFront },
]

const turkeyRegions: TurkeyRegion[] = ['Marmara', 'Ege', 'Akdeniz', 'İç Anadolu', 'Karadeniz', 'Doğu Anadolu', 'Güneydoğu Anadolu']
const turkeyMapAreas: Array<{ name: TurkeyRegion; coords: string }> = [
  { name: 'Marmara', coords: '8,15,84,3,128,18,118,66,44,74' },
  { name: 'Ege', coords: '12,72,113,67,141,135,79,190,18,160' },
  { name: 'Akdeniz', coords: '110,138,286,135,332,188,174,210,78,190' },
  { name: 'İç Anadolu', coords: '108,30,266,20,314,83,285,136,142,135,113,67' },
  { name: 'Karadeniz', coords: '130,21,270,5,440,17,472,58,314,82,266,20' },
  { name: 'Doğu Anadolu', coords: '315,84,470,60,507,103,475,169,333,188,285,136' },
  { name: 'Güneydoğu Anadolu', coords: '333,190,475,171,508,192,450,214,310,210' },
]

function TurkeyRegionMap({ value, onChange }: { value: TurkeyRegion | null; onChange: (region: TurkeyRegion) => void }) {
  return <div className="turkey-map" role="group" aria-label="Türkiye bölge seçimi"><img src="/turkey-geographic-regions.svg" useMap="#turkey-region-map" alt="Türkiye'nin yedi coğrafi bölgesi ve il sınırları" /><map name="turkey-region-map">{turkeyMapAreas.map((region) => <area key={region.name} shape="poly" coords={region.coords} alt={region.name} title={region.name} href={`#${region.name}`} onClick={(event) => { event.preventDefault(); onChange(region.name) }} />)}</map><div className="map-region-controls">{turkeyRegions.map((region) => <button key={region} type="button" className={value === region ? 'selected' : ''} onClick={() => onChange(region)}>{region}</button>)}</div><small>Harita: Wikimedia Commons, CC BY 3.0</small></div>
}

function PendingOrdersScreen({
  workOrders,
  vehicles,
  personnel,
  canRespond,
  onAccept,
  onDecline,
  onAssignVehicle,
  onAssignPersonnel,
}: {
  workOrders: WorkOrder[]
  vehicles: VehicleRecord[]
  personnel: PersonnelRecord[]
  canRespond: boolean
  onAccept: (workOrderId: string) => void
  onDecline: (workOrderId: string) => void
  onAssignVehicle: (workOrderId: string, vehicleId: string) => void
  onAssignPersonnel: (workOrderId: string, personnelId: string) => void
}) {
  const waitingOrders = [...workOrders]
    .filter((workOrder) => workOrder.status === 'waiting')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [selectedVehicleId, setSelectedVehicleId] = useState('')
  const [selectedPersonnelId, setSelectedPersonnelId] = useState('')
  const selectedOrder = waitingOrders.find((workOrder) => workOrder.id === selectedOrderId)
  const assignedVehicle = selectedOrder ? vehicles.find((vehicle) => vehicle.currentWorkOrderId === selectedOrder.id) : undefined

  if (waitingOrders.length === 0) {
    return (
      <section className="assignment-page">
        <div className="page-heading">
          <div><h1>Bekleyen işler</h1><p>İşleri incele ve yanıtını ver.</p></div>
          <span className="assignment-count">0 bekleyen iş</span>
        </div>
        <div className="assignment-no-orders"><ClipboardCheck size={34} /><h2>Bekleyen iş bulunmuyor</h2><p>Yeni bir iş emri oluşturulduğunda burada listelenecek.</p></div>
      </section>
    )
  }

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div>
          <h1>Bekleyen işler</h1>
          <p>İşleri incele ve yanıtını ver.</p>
        </div>
        <span className="assignment-count">{waitingOrders.length} bekleyen iş</span>
      </div>
      <div className="assignment-layout">
        <div className="assignment-orders">
          {waitingOrders.map((order) => (
            <button key={order.id} className={`assignment-order ${selectedOrderId === order.id ? 'selected' : ''}`} onClick={() => setSelectedOrderId(order.id)}>
              <strong>{order.code}</strong>
              <span>{order.title}</span>
              <small><MapPin size={14} /> {order.location}</small>
            </button>
          ))}
        </div>
        <aside className="assignment-detail">
          {selectedOrder ? (
            <>
              <span className="eyebrow">İŞ ONAYI</span>
              <h2>{selectedOrder.title}</h2>
              <p>{selectedOrder.code} · {selectedOrder.operator} · {selectedOrder.location}</p>
              {canRespond ? <><div className="approval-actions">
                <button className="secondary-button reject-button" onClick={() => { onDecline(selectedOrder.id); setSelectedOrderId(null) }}>
                  <XCircle size={18} /> Reddet
                </button>
                <button className="primary-button assignment-claim" onClick={() => { onAccept(selectedOrder.id); setSelectedOrderId(null) }}>
                  <CheckCircle2 size={18} /> İşi kabul et
                </button>
              </div><small className="assignment-note">Kabul edilen iş aktif işlere taşınır.</small></> : assignedVehicle ? <div className="assigned-vehicle"><span><CheckCircle2 size={17} /> Araç atandı</span><strong>{assignedVehicle.plate}</strong><small>{assignedVehicle.model}</small></div> : <><label className="field"><span>Müsait araç</span><select value={selectedVehicleId} onChange={(event) => setSelectedVehicleId(event.target.value)}><option value="">Araç seçin</option>{vehicles.filter((vehicle) => vehicle.status === 'available').map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.plate} — {vehicle.model}</option>)}</select></label><button className="primary-button assignment-claim" disabled={!selectedVehicleId} onClick={() => { onAssignVehicle(selectedOrder.id, selectedVehicleId); setSelectedVehicleId('') }}><CarFront size={18} /> Aracı ata</button><small className="assignment-note">Araç, personel işi kabul etmeden önce iş emrine atanır.</small></>}
              {!canRespond && <><label className="field"><span>Görevlendirilecek personel</span><select value={selectedPersonnelId} onChange={(event) => setSelectedPersonnelId(event.target.value)}><option value="">Personel seçin</option>{personnel.filter((person) => person.status === 'available').map((person) => <option key={person.id} value={person.id}>{person.name} — {person.region}</option>)}</select></label><button className="primary-button assignment-claim" disabled={!selectedPersonnelId} onClick={() => { onAssignPersonnel(selectedOrder.id, selectedPersonnelId); setSelectedPersonnelId('') }}><Users size={18} /> Personel ata</button><small className="assignment-note">Atanan personelin işi aktif işlere taşınır.</small></>}
            </>
          ) : (
            <div className="assignment-empty"><ClipboardCheck size={30} /><strong>Bir iş seç</strong><span>Onay veya onaylamama kararı burada verilir.</span></div>
          )}
        </aside>
      </div>
    </section>
  )
}

function ActiveOrdersScreen({ workOrders, canUpdate, onUpdate, onOpenChat }: { workOrders: WorkOrder[]; canUpdate: boolean; onUpdate: (workOrderId: string, status: string) => void; onOpenChat: (workOrder: WorkOrder) => void }) {
  const activeOrders = [...workOrders]
    .filter((workOrder) => workOrder.status === 'active')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))

  return (
    <section className="assignment-page">
      <div className="page-heading">
        <div><h1>Aktif işler</h1><p>Sahada işlem gören iş emirlerini buradan takip edebilirsin.</p></div>
        <span className="assignment-count active-count">{activeOrders.length} aktif iş</span>
      </div>
      {activeOrders.length === 0 ? (
        <div className="assignment-no-orders"><BriefcaseBusiness size={34} /><h2>Aktif iş bulunmuyor</h2><p>Onaylanan işler burada listelenecek.</p></div>
      ) : (
        <div className="active-orders-list">
          {activeOrders.map((order) => (
            <article key={order.id} className="active-order-card">
              <span className="status-badge status-active">{{ accepted: 'İş alındı', en_route: 'Yolda', on_site: 'Yapım aşamasında', paused: 'Ara verildi' }[order.apiStatus ?? 'accepted'] ?? 'Sahada'}</span>
              <div><strong>{order.code}</strong><h2>{order.title}</h2><p><MapPin size={15} /> {order.location}{order.region ? ` · ${order.region}` : ''}</p></div>
              <div className="active-order-personnel"><span>Personel</span><strong>{order.personnel}</strong></div>
              <div className="work-progress-actions">
                <button className="secondary-button" type="button" onClick={() => onOpenChat(order)}><MessageSquareText size={17} /> Sohbet</button>
                {canUpdate && <>{(order.apiStatus === 'accepted' || order.apiStatus === 'en_route') && <button className="primary-button" type="button" onClick={() => onUpdate(order.id, 'on_site')}>Yapım aşamasına al</button>}{order.apiStatus === 'on_site' && <><button className="secondary-button" type="button" onClick={() => onUpdate(order.id, 'paused')}>Ara ver</button><button className="primary-button" type="button" onClick={() => onUpdate(order.id, 'completed')}>Tamamlandı</button></>}{order.apiStatus === 'paused' && <button className="primary-button" type="button" onClick={() => onUpdate(order.id, 'on_site')}>Devam et</button>}</>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function ArchiveScreen({ workOrders, onOpenChat }: { workOrders: WorkOrder[]; onOpenChat: (workOrder: WorkOrder) => void }) {
  const completedOrders = [...workOrders]
    .filter((workOrder) => workOrder.apiStatus === 'completed')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))

  return (
    <section className="assignment-page">
      <div className="page-heading"><div><h1>Arşiv</h1><p>Tamamlanan iş emirleri burada saklanır.</p></div><span className="assignment-count active-count">{completedOrders.length} tamamlanan iş</span></div>
      {completedOrders.length === 0 ? <div className="assignment-no-orders"><ClipboardCheck size={34} /><h2>Arşivde iş bulunmuyor</h2><p>Tamamlanan iş emirleri burada görünecek.</p></div> : <div className="active-orders-list">{completedOrders.map((order) => <article key={order.id} className="active-order-card"><span className="status-badge status-active">Tamamlandı</span><div><strong>{order.code}</strong><h2>{order.title}</h2><p><MapPin size={15} /> {order.location}{order.region ? ` · ${order.region}` : ''}</p></div><div className="archive-order-actions"><div className="active-order-personnel"><span>Personel</span><strong>{order.personnel}</strong></div><button className="secondary-button" type="button" onClick={() => onOpenChat(order)}><MessageSquareText size={17} /> Sohbet</button></div></article>)}</div>}
    </section>
  )
}

function PersonnelScreen({ personnel }: { personnel: PersonnelRecord[] }) {
  return (
    <section className="assignment-page">
      <div className="page-heading"><div><h1>Personel</h1><p>Saha ekipleri ve çalışma durumları burada listelenir.</p></div><span className="assignment-count active-count">{personnel.length} personel</span></div>
      {personnel.length === 0 ? <div className="assignment-no-orders"><Users size={34} /><h2>Personel kaydı bulunmuyor</h2><p>Veritabanından gelen personel kayıtları burada görünecek.</p></div> : <div className="directory-list">{personnel.map((person) => <article key={person.id} className="directory-card"><span className="avatar">{person.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span><div><h2>{person.name}</h2><p>{person.region}</p></div><span className="status-badge status-active">{person.status}</span></article>)}</div>}
    </section>
  )
}

function VehiclesScreen({ vehicles }: { vehicles: VehicleRecord[] }) {
  return (
    <section className="assignment-page">
      <div className="page-heading"><div><h1>Araçlar</h1><p>Saha araçları ve kullanım durumları burada listelenir.</p></div><span className="assignment-count active-count">{vehicles.length} araç</span></div>
      {vehicles.length === 0 ? <div className="assignment-no-orders"><CarFront size={34} /><h2>Araç kaydı bulunmuyor</h2><p>Veritabanından gelen araç kayıtları burada görünecek.</p></div> : <div className="directory-list">{vehicles.map((vehicle) => <article key={vehicle.id} className="directory-card"><span className="metric-icon vehicle-icon"><CarFront size={20} /></span><div><h2>{vehicle.plate}</h2><p>{vehicle.model}</p></div><span className="status-badge status-active">{vehicle.status}</span></article>)}</div>}
    </section>
  )
}

function SitesScreen({ sites }: { sites: SiteRecord[] }) {
  return (
    <section className="assignment-page">
      <div className="page-heading"><div><h1>Saha kayıtları</h1><p>Operasyon sahaları ve güncel durumları burada listelenir.</p></div><span className="assignment-count active-count">{sites.length} saha</span></div>
      {sites.length === 0 ? <div className="assignment-no-orders"><Building2 size={34} /><h2>Saha kaydı bulunmuyor</h2><p>Veritabanından gelen saha kayıtları burada görünecek.</p></div> : <div className="directory-list">{sites.map((site) => <article key={site.id} className="directory-card"><span className="metric-icon waiting-icon"><Building2 size={20} /></span><div><h2>{site.name}</h2><p>{site.location}</p></div><span className="status-badge status-active">{site.status}</span></article>)}</div>}
    </section>
  )
}

const outboxStatusLabels: Record<OutboxStatus, string> = {
  pending: 'Kuyrukta',
  processing: 'İşleniyor',
  completed: 'Tamamlandı',
  failed: 'Başarısız',
}

const outboxTypeLabels: Record<OutboxEvent['type'], string> = {
  work_order_created: 'Grup oluşturma',
  work_order_claimed: 'Personel eşitleme',
  work_order_updated: 'İş emri güncelleme',
  work_order_reapproval_responded: 'Yeniden onay eşitleme',
  work_order_status_changed: 'Durum eşitleme',
}

function IntegrationScreen({ accessToken }: { accessToken: string }) {
  const [statusFilter, setStatusFilter] = useState<'all' | OutboxStatus>('all')
  const [data, setData] = useState<OutboxResponse | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    const loadEvents = async () => {
      try {
        const query = statusFilter === 'all' ? '' : `?status=${statusFilter}`
        const response = await fetch(`${API_URL}/integrations/rotachat/outbox${query}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        const result = await response.json().catch(() => null) as OutboxResponse | { message?: string } | null
        if (!response.ok || !result || !('items' in result)) {
          throw new Error(result && 'message' in result ? result.message ?? 'Entegrasyon kayıtları alınamadı.' : 'Entegrasyon kayıtları alınamadı.')
        }
        if (active) {
          setData(result)
          setError('')
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Entegrasyon kayıtları alınamadı.')
      } finally {
        if (active) setIsLoading(false)
      }
    }

    setIsLoading(true)
    void loadEvents()
    const refreshTimer = window.setInterval(() => { void loadEvents() }, 10_000)
    return () => {
      active = false
      window.clearInterval(refreshTimer)
    }
  }, [accessToken, reloadKey, statusFilter])

  const retryEvent = async (eventId: string) => {
    setRetryingId(eventId)
    setError('')
    try {
      const response = await fetch(`${API_URL}/integrations/rotachat/outbox/${eventId}/retry`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      const result = await response.json().catch(() => null) as { message?: string } | null
      if (!response.ok) throw new Error(result?.message ?? 'Event yeniden kuyruğa alınamadı.')
      setReloadKey((current) => current + 1)
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : 'Event yeniden kuyruğa alınamadı.')
    } finally {
      setRetryingId(null)
    }
  }

  const formatDate = (value: string) => new Date(value).toLocaleString('tr-TR')
  const summary = data?.summary ?? { total: 0, pending: 0, processing: 0, completed: 0, failed: 0 }

  return (
    <section className="assignment-page integration-page">
      <div className="page-heading">
        <div><h1>RotaChat entegrasyonu</h1><p>İş emri olaylarının sohbet sistemine aktarım durumunu izleyin.</p></div>
        <button className="secondary-button" type="button" disabled={isLoading} onClick={() => setReloadKey((current) => current + 1)}><RefreshCw size={17} /> Yenile</button>
      </div>

      <div className="integration-summary" aria-label="Entegrasyon durumu">
        <button type="button" className={statusFilter === 'failed' ? 'selected' : ''} onClick={() => setStatusFilter('failed')}><span>Başarısız</span><strong>{summary.failed}</strong></button>
        <button type="button" className={statusFilter === 'pending' ? 'selected' : ''} onClick={() => setStatusFilter('pending')}><span>Kuyrukta</span><strong>{summary.pending}</strong></button>
        <button type="button" className={statusFilter === 'processing' ? 'selected' : ''} onClick={() => setStatusFilter('processing')}><span>İşleniyor</span><strong>{summary.processing}</strong></button>
        <button type="button" className={statusFilter === 'completed' ? 'selected' : ''} onClick={() => setStatusFilter('completed')}><span>Tamamlandı</span><strong>{summary.completed}</strong></button>
      </div>

      <div className="integration-panel">
        <div className="integration-toolbar">
          <div><h2>Event geçmişi</h2><span>Son {data?.items.length ?? 0} / toplam {summary.total} kayıt</span></div>
          <div className="integration-filters" role="tablist" aria-label="Event durumu">
            {([['all', 'Tümü'], ['failed', 'Başarısız'], ['pending', 'Kuyrukta'], ['processing', 'İşleniyor'], ['completed', 'Tamamlandı']] as const).map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={statusFilter === value} className={statusFilter === value ? 'selected' : ''} onClick={() => setStatusFilter(value)}>{label}</button>)}
          </div>
        </div>
        {error && <div className="integration-error" role="alert">{error}</div>}
        <div className="table-wrap">
          <table className="integration-table">
            <thead><tr><th>İş emri</th><th>Olay</th><th>Durum</th><th>Deneme</th><th>Zaman</th><th>Son hata</th><th><span className="sr-only">İşlem</span></th></tr></thead>
            <tbody>
              {data?.items.map((event) => <tr key={event.id}>
                <td><strong className="work-code">{event.workOrder.code}</strong><span>{event.workOrder.title}</span></td>
                <td>{outboxTypeLabels[event.type]}</td>
                <td><span className={`status-badge integration-status-${event.status}`}>{outboxStatusLabels[event.status]}</span></td>
                <td>{event.attempts}</td>
                <td><span>{formatDate(event.createdAt)}</span>{event.status === 'failed' && <small>Sonraki: {formatDate(event.availableAt)}</small>}</td>
                <td><span className="integration-error-message" title={event.lastError ?? ''}>{event.lastError ?? '—'}</span></td>
                <td>{event.status === 'failed' && <button className="secondary-button retry-button" type="button" disabled={retryingId === event.id} onClick={() => { void retryEvent(event.id) }}><RotateCcw size={16} /> {retryingId === event.id ? 'Kuyruklanıyor' : 'Yeniden dene'}</button>}</td>
              </tr>)}
            </tbody>
          </table>
          {isLoading && !data && <div className="empty-state"><RefreshCw className="spin" size={24} /><strong>Eventler yükleniyor</strong></div>}
          {!isLoading && data?.items.length === 0 && <div className="empty-state"><Workflow size={25} /><strong>Bu durumda event bulunmuyor</strong><span>Worker kayıtları burada otomatik güncellenir.</span></div>}
        </div>
      </div>
    </section>
  )
}

type ProfileInfo = { initials: string; fullName: string; firstName: string; lastName: string; role: string; region: string }

function ProfileScreen({ profile }: { profile: ProfileInfo }) {
  return (
    <section className="assignment-page profile-page">
      <div className="page-heading">
        <div><h1>Profilim</h1><p>Hesap bilgilerinizi buradan görüntüleyebilirsiniz.</p></div>
      </div>
      <article className="profile-card">
        <span className="profile-avatar">{profile.initials}</span>
        <div className="profile-card-heading"><h2>{profile.fullName}</h2><p>{profile.role}</p></div>
        <dl className="profile-details">
          <div><dt>Ad</dt><dd>{profile.firstName}</dd></div>
          <div><dt>Soyad</dt><dd>{profile.lastName}</dd></div>
          <div><dt>Rol</dt><dd>{profile.role}</dd></div>
          <div><dt>Sorumlu bölge</dt><dd>{profile.region}</dd></div>
        </dl>
      </article>
    </section>
  )
}

function App() {
  const [session, setSession] = useState<AuthSession | null>(() => {
    const stored = sessionStorage.getItem('rotatakip:session')
    return stored ? JSON.parse(stored) as AuthSession : null
  })
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([])
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([])
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([])
  const [sites] = useState<SiteRecord[]>([])
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | WorkStatus>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [chatWorkOrder, setChatWorkOrder] = useState<WorkOrder | null>(null)
  const [newOrderRegion, setNewOrderRegion] = useState<TurkeyRegion | null>(null)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [activePage, setActivePage] = useState<'overview' | 'assignment' | 'active' | 'personnel' | 'vehicles' | 'sites' | 'archive' | 'integration' | 'profile'>('overview')

  useEffect(() => {
    if (!session) return

    const loadWorkOrders = async () => {
      try {
        const response = await fetch(`${API_URL}/work-orders`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        })
        if (!response.ok) return
        const result = await response.json() as ApiWorkOrder[]
        setWorkOrders(result.map(toUiWorkOrder))
      } catch {
        // Backend geçici olarak kapalıysa mevcut ekran açık kalır.
      }
    }

    void loadWorkOrders()
    const refreshTimer = window.setInterval(() => { void loadWorkOrders() }, 5000)
    return () => window.clearInterval(refreshTimer)
  }, [session])

  useEffect(() => {
    if (!session) return
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/vehicles`, { headers: { Authorization: `Bearer ${session.accessToken}` } })
        if (!response.ok) return
        const result = await response.json() as ApiVehicle[]
        setVehicles(result)
      } catch {
        // Araç listesi geçici olarak alınamazsa atama alanı boş kalır.
      }
    })()
  }, [session])

  useEffect(() => {
    if (!session) return
    void (async () => {
      try {
        const response = await fetch(`${API_URL}/personnel`, { headers: { Authorization: `Bearer ${session.accessToken}` } })
        if (!response.ok) return
        const result = await response.json() as ApiPersonnel[]
        setPersonnel(result.map((person) => ({ id: person.id, name: person.fullName, region: person.region, status: person.availabilityStatus })))
      } catch {
        // Personel listesi geçici olarak alınamazsa atama alanı boş kalır.
      }
    })()
  }, [session])

  const filteredWorkOrders = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('tr-TR')

    return workOrders.filter((workOrder) => {
      const matchesFilter =
        activeFilter === 'all' || workOrder.status === activeFilter
      const matchesSearch =
        query.length === 0 ||
        [
          workOrder.code,
          workOrder.title,
          workOrder.operator,
          workOrder.location,
          workOrder.personnel,
        ].some((value) => value.toLocaleLowerCase('tr-TR').includes(query))

      return matchesFilter && matchesSearch
    })
  }, [activeFilter, search, workOrders])
  const waitingCount = workOrders.filter((workOrder) => workOrder.status === 'waiting').length
  const activeCount = workOrders.filter((workOrder) => workOrder.status === 'active').length

  if (!session) return <LoginScreen onLogin={setSession} />

  const canCreateWorkOrder = ['province_manager', 'region_manager', 'superadmin'].includes(session.user.role)
  const profile: ProfileInfo = session.user.role === 'personnel'
    ? { initials: 'P', fullName: 'Personel', firstName: 'Personel', lastName: '-', role: 'Saha personeli', region: session.user.region ?? 'Marmara' }
    : { initials: 'GC', fullName: 'Gülsima Canpolat', firstName: 'Gülsima', lastName: 'Canpolat', role: 'Bölge sorumlusu', region: session.user.region ?? 'Marmara' }

  const respondToWorkOrder = async (workOrderId: string, action: 'claim' | 'decline') => {
    try {
      const response = await fetch(`${API_URL}/work-orders/${workOrderId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      const result = await response.json() as ApiWorkOrder | { message?: string }
      if (!response.ok || !('id' in result)) throw new Error('message' in result ? result.message ?? 'İş emri güncellenemedi.' : 'İş emri güncellenemedi.')
      setWorkOrders((current) => action === 'decline'
        ? current.filter((workOrder) => workOrder.id !== workOrderId)
        : current.map((workOrder) => workOrder.id === workOrderId ? toUiWorkOrder(result) : workOrder))
    } catch (responseError) {
      window.alert(responseError instanceof Error ? responseError.message : 'İş emri güncellenemedi.')
    }
  }

  const assignVehicleToWorkOrder = async (workOrderId: string, vehicleId: string) => {
    try {
      const response = await fetch(`${API_URL}/vehicles/${vehicleId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({ workOrderId }),
      })
      const result = await response.json() as ApiVehicle | { message?: string }
      if (!response.ok || !('id' in result)) throw new Error('message' in result ? result.message ?? 'Araç atanamadı.' : 'Araç atanamadı.')
      setVehicles((current) => current.map((vehicle) => vehicle.id === vehicleId ? result : vehicle))
    } catch (assignmentError) {
      window.alert(assignmentError instanceof Error ? assignmentError.message : 'Araç atanamadı.')
    }
  }

  const assignPersonnelToWorkOrder = async (workOrderId: string, personnelId: string) => {
    try {
      const response = await fetch(`${API_URL}/work-orders/${workOrderId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({ personnelId }),
      })
      const result = await response.json() as ApiWorkOrder | { message?: string }
      if (!response.ok || !('id' in result)) throw new Error('message' in result ? result.message ?? 'Personel atanamadı.' : 'Personel atanamadı.')
      const assignedName = personnel.find((person) => person.id === personnelId)?.name ?? 'Personel'
      setWorkOrders((current) => current.map((workOrder) => workOrder.id === workOrderId ? { ...toUiWorkOrder(result), personnel: assignedName } : workOrder))
    } catch (assignmentError) {
      window.alert(assignmentError instanceof Error ? assignmentError.message : 'Personel atanamadı.')
    }
  }

  const updateWorkOrderProgress = async (workOrderId: string, status: string) => {
    try {
      const response = await fetch(`${API_URL}/work-orders/${workOrderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({ status }),
      })
      const result = await response.json() as ApiWorkOrder | { message?: string }
      if (!response.ok || !('id' in result)) throw new Error('message' in result ? result.message ?? 'İş süreci güncellenemedi.' : 'İş süreci güncellenemedi.')
      setWorkOrders((current) => current.map((workOrder) => workOrder.id === workOrderId ? toUiWorkOrder(result) : workOrder))
    } catch (progressError) {
      window.alert(progressError instanceof Error ? progressError.message : 'İş süreci güncellenemedi.')
    }
  }

  const handleCreateWorkOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const operator = String(form.get('operator'))
    const operatorCode: Record<string, string> = {
      'Turkcell Mobil': 'turkcell_mobile',
      'Vodafone Mobil': 'vodafone_mobile',
      'Turkcell Sabit': 'turkcell_fixed',
      'Vodafone Sabit': 'vodafone_fixed',
    }

    const workType: Record<string, string> = {
      'Arıza müdahalesi': 'fault_response',
      'Yakıt takviyesi': 'fuel_supply',
      'Periyodik bakım': 'periodic_maintenance',
      'Saha kontrolü': 'site_inspection',
    }
    const location = String(form.get('location')).trim()
    const province = location.split('/')[0].trim() || location

    try {
      const response = await fetch(`${API_URL}/work-orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.accessToken}` },
        body: JSON.stringify({
          code: `${operatorCode[operator] ?? 'WO'}-${Date.now()}`,
          title: String(form.get('title')),
          description: String(form.get('title')),
          operator: operatorCode[operator],
          workType: workType[String(form.get('jobType'))],
          region: newOrderRegion,
          province,
          siteId: 'manual-site',
          mapPinCode: 'manual-pin',
          address: location,
          latitude: 0,
          longitude: 0,
          requiredPersonnelCount: Number(form.get('personnelCount')),
          vehicleRequired: false,
          createdBy: session.user.id,
        }),
      })
      const result = await response.json() as ApiWorkOrder | { message?: string }
      if (!response.ok || !('id' in result)) throw new Error('message' in result ? result.message ?? 'İş emri oluşturulamadı.' : 'İş emri oluşturulamadı.')
      setWorkOrders((current) => [toUiWorkOrder(result), ...current])
      setIsModalOpen(false)
      setNewOrderRegion(null)
    } catch (createError) {
      window.alert(createError instanceof Error ? createError.message : 'İş emri oluşturulamadı.')
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${isSidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-logo-frame">
            <img className="brand-logo" src="/rota-takip-logo.png" alt="RotaTakip" />
          </span>
          <strong className="brand-title">ROTA TAKİP</strong>
          <button
            className="icon-button sidebar-close"
            type="button"
            aria-label="Menüyü kapat"
            title="Menüyü kapat"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <nav className="primary-nav" aria-label="Ana menü">
          <span className="nav-heading">OPERASYON</span>
          {navItems.map(({ label, icon: Icon, active, badge }, index) => {
            const displayedBadge = index === 1 ? String(waitingCount) : index === 2 ? String(activeCount) : badge
            return (
            <button
              key={label}
              type="button"
              className={`nav-item ${(index === 1 ? activePage === 'assignment' : index === 2 ? activePage === 'active' : index === 3 ? activePage === 'personnel' : index === 4 ? activePage === 'vehicles' : activePage === 'overview' && active) ? 'active' : ''}`}
              onClick={() => { if (index === 1) setActivePage('assignment'); if (index === 2) setActivePage('active'); if (index === 3) setActivePage('personnel'); if (index === 4) setActivePage('vehicles'); if (index === 0) setActivePage('overview'); setIsSidebarOpen(false) }}
            >
              <Icon size={19} />
              <span>{label}</span>
              {displayedBadge && <span className="nav-badge">{displayedBadge}</span>}
            </button>
            )
          })}
          <span className="nav-heading management-heading">YÖNETİM</span>
          <button className={`nav-item ${activePage === 'sites' ? 'active' : ''}`} type="button" onClick={() => { setActivePage('sites'); setIsSidebarOpen(false) }}>
            <Building2 size={19} />
            <span>Saha Kayıtları</span>
          </button>
          <button className={`nav-item ${activePage === 'archive' ? 'active' : ''}`} type="button" onClick={() => { setActivePage('archive'); setIsSidebarOpen(false) }}>
            <ClipboardCheck size={19} />
            <span>Arşiv</span>
          </button>
          {session.user.role === 'superadmin' && <button className={`nav-item ${activePage === 'integration' ? 'active' : ''}`} type="button" onClick={() => { setActivePage('integration'); setIsSidebarOpen(false) }}>
            <Workflow size={19} />
            <span>Entegrasyon</span>
          </button>}
        </nav>

        <button className={`sidebar-user ${activePage === 'profile' ? 'active' : ''}`} type="button" onClick={() => { setActivePage('profile'); setIsSidebarOpen(false) }}>
          <span className="avatar">{profile.initials}</span>
          <div>
            <strong>{profile.fullName}</strong>
            <span>{profile.role}</span>
          </div>
          <ChevronDown size={16} />
        </button>
      </aside>

      {isSidebarOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          aria-label="Menüyü kapat"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-label="Menüyü aç"
              title="Menüyü aç"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu size={21} />
            </button>
            <div>
              <span>RotaTakip</span>
              <strong>Genel Bakış</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="global-search">
              <Search size={18} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="İş kodu, saha veya personel ara"
                aria-label="İşlerde ara"
              />
            </div>
            <button
              className="icon-button notification-button"
              type="button"
              aria-label="Bildirimler"
              title="Bildirimler"
            >
              <Bell size={20} />
              <span />
            </button>
          </div>
        </header>

        {activePage === 'assignment' && <PendingOrdersScreen workOrders={workOrders} vehicles={vehicles} personnel={personnel} canRespond={session.user.role === 'personnel'} onAccept={(workOrderId) => { void respondToWorkOrder(workOrderId, 'claim') }} onDecline={(workOrderId) => { void respondToWorkOrder(workOrderId, 'decline') }} onAssignVehicle={(workOrderId, vehicleId) => { void assignVehicleToWorkOrder(workOrderId, vehicleId) }} onAssignPersonnel={(workOrderId, personnelId) => { void assignPersonnelToWorkOrder(workOrderId, personnelId) }} />}
        {activePage === 'active' && <ActiveOrdersScreen workOrders={workOrders} canUpdate={session.user.role === 'personnel'} onUpdate={(workOrderId, status) => { void updateWorkOrderProgress(workOrderId, status) }} onOpenChat={setChatWorkOrder} />}
        {activePage === 'archive' && <ArchiveScreen workOrders={workOrders} onOpenChat={setChatWorkOrder} />}
        {activePage === 'personnel' && <PersonnelScreen personnel={personnel} />}
        {activePage === 'vehicles' && <VehiclesScreen vehicles={vehicles} />}
        {activePage === 'sites' && <SitesScreen sites={sites} />}
        {activePage === 'integration' && <IntegrationScreen accessToken={session.accessToken} />}
        {activePage === 'profile' && <ProfileScreen profile={profile} />}
        <div className={`content-area ${activePage === 'overview' ? '' : 'overview-hidden'}`}>
          <section className="page-heading">
            <div>
              <h1>Operasyon özeti</h1>
              <p>3 Ağustos 2026, Pazartesi</p>
            </div>
            {canCreateWorkOrder && (
              <button
              className="primary-button"
              type="button"
              onClick={() => { setNewOrderRegion(null); setIsModalOpen(true) }}
            >
              <Plus size={18} />
              Yeni iş emri
              </button>
            )}
          </section>

          <section className="metric-grid" aria-label="Operasyon metrikleri">
            <button className="metric-card metric-card-action" type="button" onClick={() => setActivePage('assignment')}>
              <span className="metric-icon waiting-icon"><Clock3 size={20} /></span>
              <div>
                <span>Bekleyen işler</span>
                <strong>{waitingCount}</strong>
                <small>{waitingCount === 0 ? 'Kayıt bulunmuyor' : 'Onay bekliyor'}</small>
              </div>
            </button>
            <button className="metric-card metric-card-action" type="button" onClick={() => setActivePage('active')}>
              <span className="metric-icon active-icon"><BriefcaseBusiness size={20} /></span>
              <div>
                <span>Aktif işler</span>
                <strong>{activeCount}</strong>
                <small>{activeCount === 0 ? 'Kayıt bulunmuyor' : 'Sahada işlem görüyor'}</small>
              </div>
            </button>
            <button className="metric-card metric-card-action" type="button" onClick={() => setActivePage('personnel')}>
              <span className="metric-icon personnel-icon"><Users size={20} /></span>
              <div>
                <span>Müsait personel</span>
                <strong>{personnel.length}</strong>
                <small>{personnel.length === 0 ? 'Kayıt bulunmuyor' : 'Kayıtlı personel'}</small>
              </div>
            </button>
            <button className="metric-card metric-card-action" type="button" onClick={() => setActivePage('vehicles')}>
              <span className="metric-icon vehicle-icon"><CarFront size={20} /></span>
              <div>
                <span>Boştaki araçlar</span>
                <strong>{vehicles.length}</strong>
                <small>{vehicles.length === 0 ? 'Kayıt bulunmuyor' : 'Kayıtlı araç'}</small>
              </div>
            </button>
          </section>

          <section className="workspace-grid">
            <div className="work-panel">
              <div className="panel-header">
                <div>
                  <h2>İş emirleri</h2>
                  <span>{filteredWorkOrders.length} kayıt gösteriliyor</span>
                </div>
              </div>

              <div className="status-tabs" role="tablist" aria-label="İş durumu">
                {([
                  ['all', 'Tümü'],
                  ['waiting', 'Bekleyen'],
                  ['active', 'Aktif'],
                  ['approval', 'Onay bekleyen'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === value}
                    className={activeFilter === value ? 'selected' : ''}
                    onClick={() => setActiveFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>İş emri</th>
                      <th>Konum</th>
                      <th>Durum</th>
                      <th>Personel</th>
                      <th>Oluşturma</th>
                      <th><span className="sr-only">İşlemler</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkOrders.map((workOrder) => (
                      <tr key={workOrder.id}>
                        <td>
                          <strong className="work-code">{workOrder.code}</strong>
                          <span>{workOrder.title}</span>
                          <small>{workOrder.operator}</small>
                        </td>
                        <td>
                          <span className="location-cell">
                            <MapPin size={15} />
                            {workOrder.location}
                          </span>
                        </td>
                        <td>
                          <span className={`status-badge status-${workOrder.status}`}>
                            {statusLabels[workOrder.status]}
                          </span>
                        </td>
                        <td>{workOrder.personnel}</td>
                        <td>{workOrder.createdAt}</td>
                        <td>
                          <button
                            className="icon-button row-action"
                            type="button"
                            aria-label={`${workOrder.code} sohbetini aç`}
                            title="İş sohbetini aç"
                            onClick={() => setChatWorkOrder(workOrder)}
                          >
                            <MoreHorizontal size={20} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredWorkOrders.length === 0 && (
                  <div className="empty-state">
                    <Search size={24} />
                    <strong>Eşleşen iş emri bulunamadı</strong>
                    <span>Arama metnini veya durum filtresini değiştirin.</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      {chatWorkOrder && <WorkOrderChatDialog workOrder={chatWorkOrder} accessToken={session.accessToken} onClose={() => setChatWorkOrder(null)} />}

      {isModalOpen && (
        <div className="modal-backdrop" role="presentation">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="new-work-title">
            <div className="modal-header">
              <div>
                <span>İŞ EMRİ</span>
                <h2 id="new-work-title">Yeni iş oluştur</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Pencereyi kapat"
                title="Kapat"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateWorkOrder}>
              <label className="field full-field">
                <span>İş başlığı</span>
                <input name="title" required placeholder="Örn. Jeneratör yakıt takviyesi" />
              </label>
              <div className="form-grid">
                <label className="field">
                  <span>Operatör</span>
                  <select name="operator" defaultValue="Turkcell Mobil" required>
                    <option>Turkcell Mobil</option>
                    <option>Vodafone Mobil</option>
                    <option>Turkcell Sabit</option>
                    <option>Vodafone Sabit</option>
                  </select>
                </label>
                <label className="field">
                  <span>İş tipi</span>
                  <select name="jobType" defaultValue="Arıza müdahalesi" required>
                    <option>Arıza müdahalesi</option>
                    <option>Yakıt takviyesi</option>
                    <option>Periyodik bakım</option>
                    <option>Saha kontrolü</option>
                  </select>
                </label>
                <label className="field">
                  <span>Saha</span>
                  <select name="location" defaultValue="" required>
                    <option value="" disabled>Saha seçin</option>
                    <option value="İstanbul / Üsküdar">İstanbul - Üsküdar Saha Noktası</option>
                    <option value="İstanbul / Kadıköy">İstanbul - Kadıköy Saha Noktası</option>
                    <option value="Ankara / Çankaya">Ankara - Çankaya Saha Noktası</option>
                    <option value="İzmir / Bornova">İzmir - Bornova Saha Noktası</option>
                    <option value="Antalya / Muratpaşa">Antalya - Muratpaşa Saha Noktası</option>
                  </select>
                </label>
                <label className="field">
                  <span>Gerekli personel</span>
                  <input name="personnelCount" type="number" min="1" max="20" defaultValue="1" required />
                </label>
              </div>
              <div className="region-picker modal-region-picker">
                <div><strong>İş bölgesi</strong><span>{newOrderRegion ?? 'Haritadan bölge seçin'}</span></div>
                <TurkeyRegionMap value={newOrderRegion} onChange={setNewOrderRegion} />
              </div>
              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setIsModalOpen(false)}>
                  Vazgeç
                </button>
                <button className="primary-button" type="submit" disabled={!newOrderRegion}>
                  <Plus size={18} />
                  İş emrini oluştur
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
