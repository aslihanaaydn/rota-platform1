import { type FormEvent, useMemo, useState } from 'react'
import {
  Archive,
  Bell,
  BriefcaseBusiness,
  Building2,
  CarFront,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  Filter,
  LayoutDashboard,
  MapPin,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Users,
  X,
} from 'lucide-react'
import './App.css'

type WorkStatus = 'waiting' | 'active' | 'paused' | 'approval'

type WorkOrder = {
  id: number
  code: string
  title: string
  operator: string
  location: string
  status: WorkStatus
  personnel: string
  createdAt: string
}

const initialWorkOrders: WorkOrder[] = [
  {
    id: 1,
    code: 'TM-EF-132201',
    title: 'Jeneratör yakıt takviyesi',
    operator: 'Turkcell Mobil',
    location: 'Efeler / Girne Mah.',
    status: 'waiting',
    personnel: 'Atama bekliyor',
    createdAt: '12 dk önce',
  },
  {
    id: 2,
    code: 'VM-EF-132187',
    title: 'Saha enerji arızası',
    operator: 'Vodafone Mobil',
    location: 'Efeler / Ata Mah.',
    status: 'active',
    personnel: 'Mert Demir',
    createdAt: '34 dk önce',
  },
  {
    id: 3,
    code: 'TS-KS-081044',
    title: 'Periyodik saha kontrolü',
    operator: 'Turkcell Sabit',
    location: 'Kuşadası / Davutlar',
    status: 'paused',
    personnel: 'Selin Aras',
    createdAt: '1 sa önce',
  },
  {
    id: 4,
    code: 'VS-EF-132166',
    title: 'Kabin iklimlendirme arızası',
    operator: 'Vodafone Sabit',
    location: 'Efeler / Işıklı',
    status: 'approval',
    personnel: 'Can Aksoy',
    createdAt: '2 sa önce',
  },
  {
    id: 5,
    code: 'TM-NZ-117092',
    title: 'Anten ve bağlantı kontrolü',
    operator: 'Turkcell Mobil',
    location: 'Nazilli / Yeni Sanayi',
    status: 'waiting',
    personnel: 'Atama bekliyor',
    createdAt: '3 sa önce',
  },
]

const statusLabels: Record<WorkStatus, string> = {
  waiting: 'Bekliyor',
  active: 'Sahada',
  paused: 'Ara verildi',
  approval: 'Onay bekliyor',
}

const navItems = [
  { label: 'Genel Bakış', icon: LayoutDashboard, active: true },
  { label: 'Bekleyen İşler', icon: Clock3, badge: '8' },
  { label: 'Aktif İşler', icon: BriefcaseBusiness, badge: '12' },
  { label: 'Personel', icon: Users },
  { label: 'Araçlar', icon: CarFront },
  { label: 'Arşiv', icon: Archive },
]

function App() {
  const [workOrders, setWorkOrders] = useState(initialWorkOrders)
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<'all' | WorkStatus>('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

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

  const handleCreateWorkOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const operator = String(form.get('operator'))
    const operatorCode: Record<string, string> = {
      'Turkcell Mobil': 'TM',
      'Vodafone Mobil': 'VM',
      'Turkcell Sabit': 'TS',
      'Vodafone Sabit': 'VS',
    }

    setWorkOrders((current) => [
      {
        id: Date.now(),
        code: `${operatorCode[operator]}-EF-${132202 + current.length}`,
        title: String(form.get('title')),
        operator,
        location: String(form.get('location')),
        status: 'waiting',
        personnel: 'Atama bekliyor',
        createdAt: 'Şimdi',
      },
      ...current,
    ])
    setIsModalOpen(false)
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${isSidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">R</span>
          <div>
            <strong>ROTA</strong>
            <span>Takip</span>
          </div>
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
          {navItems.map(({ label, icon: Icon, active, badge }) => (
            <button
              key={label}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => setIsSidebarOpen(false)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {badge && <span className="nav-badge">{badge}</span>}
            </button>
          ))}
          <span className="nav-heading management-heading">YÖNETİM</span>
          <button className="nav-item" type="button">
            <Building2 size={19} />
            <span>Saha Kayıtları</span>
          </button>
          <button className="nav-item" type="button">
            <Settings2 size={19} />
            <span>Sistem Ayarları</span>
          </button>
        </nav>

        <div className="sidebar-user">
          <span className="avatar">EC</span>
          <div>
            <strong>Emir Canbaz</strong>
            <span>Bölge sorumlusu</span>
          </div>
          <ChevronDown size={16} />
        </div>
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

        <div className="content-area">
          <section className="page-heading">
            <div>
              <h1>Operasyon özeti</h1>
              <p>3 Ağustos 2026, Pazartesi</p>
            </div>
            <button
              className="primary-button"
              type="button"
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={18} />
              Yeni iş emri
            </button>
          </section>

          <section className="metric-grid" aria-label="Operasyon metrikleri">
            <article className="metric-card">
              <span className="metric-icon waiting-icon"><Clock3 size={20} /></span>
              <div>
                <span>Bekleyen işler</span>
                <strong>8</strong>
                <small>2 iş kritik sürede</small>
              </div>
            </article>
            <article className="metric-card">
              <span className="metric-icon active-icon"><BriefcaseBusiness size={20} /></span>
              <div>
                <span>Aktif işler</span>
                <strong>12</strong>
                <small>7 ekip sahada</small>
              </div>
            </article>
            <article className="metric-card">
              <span className="metric-icon personnel-icon"><Users size={20} /></span>
              <div>
                <span>Müsait personel</span>
                <strong>19</strong>
                <small>32 personelden</small>
              </div>
            </article>
            <article className="metric-card">
              <span className="metric-icon vehicle-icon"><CarFront size={20} /></span>
              <div>
                <span>Boştaki araçlar</span>
                <strong>14</strong>
                <small>21 araçtan</small>
              </div>
            </article>
          </section>

          <section className="workspace-grid">
            <div className="work-panel">
              <div className="panel-header">
                <div>
                  <h2>İş emirleri</h2>
                  <span>{filteredWorkOrders.length} kayıt gösteriliyor</span>
                </div>
                <button className="secondary-button" type="button">
                  <Filter size={17} />
                  Filtrele
                </button>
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
                            aria-label={`${workOrder.code} işlemleri`}
                            title="İşlemler"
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

            <aside className="activity-panel">
              <div className="panel-header compact">
                <div>
                  <h2>Saha akışı</h2>
                  <span>Son güncellemeler</span>
                </div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Akışı yenile"
                  title="Akışı yenile"
                >
                  <Clock3 size={18} />
                </button>
              </div>
              <div className="activity-list">
                <div className="activity-item">
                  <span className="timeline-dot success"><CheckCircle2 size={15} /></span>
                  <div>
                    <strong>VM-EF-132187</strong>
                    <p>Mert Demir sahaya ulaştı.</p>
                    <small>8 dakika önce</small>
                  </div>
                </div>
                <div className="activity-item">
                  <span className="timeline-dot route"><CarFront size={15} /></span>
                  <div>
                    <strong>TM-CK-095411</strong>
                    <p>Ekip yola çıktı, araç 09 RTA 24.</p>
                    <small>21 dakika önce</small>
                  </div>
                </div>
                <div className="activity-item">
                  <span className="timeline-dot waiting"><ClipboardCheck size={15} /></span>
                  <div>
                    <strong>VS-EF-132166</strong>
                    <p>İş değişikliği personel onayı bekliyor.</p>
                    <small>37 dakika önce</small>
                  </div>
                </div>
              </div>
              <button className="text-button" type="button">Tüm hareketleri görüntüle</button>
            </aside>
          </section>
        </div>
      </main>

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
                  <span>İl / ilçe</span>
                  <input name="location" required placeholder="Efeler / Girne Mah." />
                </label>
                <label className="field">
                  <span>Gerekli personel</span>
                  <input name="personnelCount" type="number" min="1" max="20" defaultValue="1" required />
                </label>
              </div>
              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setIsModalOpen(false)}>
                  Vazgeç
                </button>
                <button className="primary-button" type="submit">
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
