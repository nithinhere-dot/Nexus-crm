
import LoginForm from './LoginForm'

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      {/* Branding panel */}
      <section className="relative hidden min-h-screen overflow-hidden bg-linear-to-br from-slate-950 via-slate-900 to-indigo-950 px-12 py-16 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        {/* Decorative background elements */}
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="relative z-10">
          <h1 className="text-3xl font-bold tracking-tight">
            Nexus<span className="text-indigo-400">.</span>
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Customer Relationship Management
          </p>
        </div>

        <div className="relative z-10 max-w-xl">
          <div className="mb-8 inline-flex rounded-full border border-indigo-400/20 bg-indigo-400/10 px-4 py-2 text-sm text-indigo-300">
            Manage relationships. Grow together.
          </div>

          <h2 className="text-5xl font-semibold leading-tight tracking-tight xl:text-6xl">
            Everything your team needs,
            <span className="text-indigo-400"> connected.</span>
          </h2>

          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-400">
            Bring your customers, leads, deals and team together in one
            organized workspace.
          </p>
        </div>

        <div className="relative z-10 text-sm text-slate-500">
          © {new Date().getFullYear()} Nexus CRM. All rights reserved.
        </div>
      </section>

      {/* Login panel */}
      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Nexus<span className="text-indigo-600">.</span>
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Customer Relationship Management
            </p>
          </div>

          <LoginForm />
        </div>
      </section>
    </main>
  )
}
