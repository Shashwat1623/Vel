import { useState } from 'react'
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  MessageSquare,
  Bot,
  FileText,
  Menu,
  X,
  Moon,
  Sun,
  LogOut,
  Building2,
  User,
  LayoutDashboard,
  BookOpen
} from 'lucide-react'
import { clsx } from 'clsx'
import { useAuthStore } from '@/store/auth'

const navigation = [
  { name: 'Chat', href: '/chat', icon: MessageSquare, roles: ['admin', 'viewer'] },
  { name: 'Agents', href: '/admin/agents', icon: Bot, roles: ['admin'] },
  { name: 'Knowledge', href: '/admin/knowledge', icon: BookOpen, roles: ['admin'] },
  { name: 'Users', href: '/admin/users', icon: User, roles: ['admin'] },
  // Layout.tsx
  {
    name: 'Dashboard',
    href: '/admin/dashboard',
    icon: LayoutDashboard,
    roles: ['super_admin', 'admin']
  },
  { name: 'Organizations', href: '/admin/organizations', icon: Building2, roles: ['super_admin'] },
  { name: 'Agent Types', href: '/admin/agent-types', icon: Bot, roles: ['super_admin'] },
  { name: 'Audit Logs', href: '/admin/audit', icon: FileText, roles: ['super_admin', 'admin', 'viewer'] },
]

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()

  const toggleDarkMode = () => {
    setDarkMode(!darkMode)
    document.documentElement.classList.toggle('dark')
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // Filter navigation based on user role
  const filteredNavigation = navigation.filter(
    (item) => !item.roles || (user?.role && item.roles.includes(user.role))
  )

  return (
    <div className="min-h-screen bg-secondary/30">
      {/* Mobile sidebar */}
      <div className={clsx(
        'fixed inset-0 z-50 lg:hidden',
        sidebarOpen ? 'block' : 'hidden'
      )}>
        <div
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
        <div className="fixed inset-y-0 left-0 w-64 bg-background border-r border-border shadow-2xl">
          <div className="flex items-center justify-between h-16 px-6">
            <span className="text-xl font-bold tracking-tight text-primary">AI Agents</span>
            <button onClick={() => setSidebarOpen(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="p-4 space-y-1">
            {filteredNavigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={clsx(
                  'flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                  location.pathname.startsWith(item.href)
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-white dark:hover:bg-slate-800'
                )}
              >
                <item.icon className="w-5 h-5 mr-3" />
                {item.name}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-72 lg:flex-col">
        <div className="flex flex-col flex-1 bg-background border-r border-border/60">
          <div className="flex items-center h-16 px-6">
            <Bot className="w-7 h-7 mr-2 text-primary" />
            <span className="text-xl font-bold tracking-tight text-foreground">
              AI Agents
            </span>
          </div>
          <nav className="flex-1 px-4 py-6 space-y-1.5">
            {filteredNavigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={clsx(
                  'flex items-center px-4 py-3 rounded-2xl text-sm font-medium transition-all duration-200',
                  location.pathname.startsWith(item.href)
                    ? 'bg-primary/10 text-primary shadow-sm shadow-indigo-100 dark:shadow-none'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                )}
              >
                <item.icon className={clsx("w-5 h-5 mr-3 transition-colors", location.pathname.startsWith(item.href) ? "text-primary" : "text-muted-foreground")} />
                {item.name}
              </Link>
            ))}
          </nav>

          {/* User Profile in Sidebar Bottom (Desktop) */}
          <div className="p-4 m-4 mt-auto border border-border/50 rounded-2xl bg-secondary/30">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold shadow-sm">
                {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate text-foreground">{user?.firstName || 'User'}</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-72 flex flex-col min-h-screen transition-all duration-300 ease-in-out">
        {/* Header */}
        <header className="sticky top-0 z-40 flex items-center h-16 px-8 gap-4 bg-background/80 backdrop-blur-xl border-b border-border/40">
          <button
            className="lg:hidden p-2 -ml-2 rounded-xl hover:bg-secondary"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumbs Placeholder */}
          <div className="flex items-center text-sm">
            <span className="text-muted-foreground">App</span>
            <span className="mx-2 text-muted-foreground">/</span>
            <span className="font-semibold text-foreground">
              {navigation.find(n => location.pathname.startsWith(n.href))?.name || 'Dashboard'}
            </span>
          </div>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <button
              onClick={toggleDarkMode}
              className="p-2.5 rounded-xl hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            >
              {darkMode ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            <button
              onClick={handleLogout}
              className="p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/10 text-muted-foreground hover:text-red-600 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-8 w-full">
          <div className="fade-in max-w-[1600px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
