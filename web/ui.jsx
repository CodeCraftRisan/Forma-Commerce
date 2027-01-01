import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ShoppingBag,
  Heart,
  Search,
  UserRound,
  X,
  Plus,
  Minus,
  ArrowRight,
  ArrowUpRight,
  SlidersHorizontal,
  Package,
  Check,
  ChevronDown,
  Truck,
  Store,
  Boxes,
  RefreshCw,
} from "lucide-react";
import "./ui.css";

const money = (n) => "৳" + n.toLocaleString("en-US");
const storage = sessionStorage;
const saved = (k) => JSON.parse(storage.getItem(k) || "null");
async function api(path, body, method = body ? "POST" : "GET") {
  const token = storage.getItem("token");
  const r = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) {
    storage.removeItem("token");
    throw Error("Demo expired. Reload to start a fresh shop.");
  }
  const data = await r.json().catch(() => null);
  if (!r.ok)
    throw Error(
      data?.message || "Could not complete this action. Refresh and try again.",
    );
  return data;
}
function Photo({ p }) {
  return (
    <div
      className="photo"
      role="img"
      aria-label={p.name}
      style={{
        backgroundPosition: `${(p.sku % 3) * 50}% ${Math.floor(p.sku / 3) * 50}%`,
      }}
    />
  );
}
function Drawer({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="between bar">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Edit({ p, save, busy }) {
  return (
    <form
      className="edit"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        save(p, {
          units: Number(f.get("units")),
          price: Number(f.get("price")),
          version: p.version,
        });
      }}
    >
      <Photo p={p} />
      <b>{p.name}</b>
      <label>
        Price (BDT)
        <input
          required
          min="1"
          max="1000000"
          name="price"
          type="number"
          defaultValue={p.price}
        />
      </label>
      <label>
        Stock
        <input
          required
          min="0"
          max="999"
          name="units"
          type="number"
          defaultValue={p.units}
        />
      </label>
      <button className="dark" disabled={busy}>
        Save
      </button>
    </form>
  );
}
function App() {
  const [data, set] = useState(null),
    [view, show] = useState("Shop"),
    [panel, open] = useState(""),
    [sku, select] = useState(0);
  const [cat, filter] = useState("All"),
    [q, query] = useState(""),
    [sort, order] = useState("Featured");
  const [bag, change] = useState(saved("bag") || {}),
    [likes, fav] = useState(saved("likes") || []);
  const [delivery, ship] = useState("Dhaka"),
    [payment, pay] = useState("Approve");
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [notice, toast] = useState("");
  const lock = useRef(false);
  async function refresh() {
    const d = await api("store");
    if (storage.getItem("shop") !== d.shop) {
      storage.setItem("shop", d.shop);
      update({});
      favorite([]);
    }
    set(d);
    return d;
  }
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    toast("");
    try {
      await fn();
    } catch (e) {
      warn(e.message);
      if (storage.token) await refresh().catch(() => {});
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  function navigate(tab) {
    show(tab);
    open("");
    warn("");
    query("");
    filter("All");
    order("Featured");
    window.scrollTo(0, 0);
  }
  async function account(role) {
    const { token } = await api("demo?role=" + role, {});
    storage.setItem("token", token);
    await refresh();
    navigate(role === "admin" ? "Inventory" : "Shop");
  }
  useEffect(() => {
    run(async () => {
      if (storage.token) {
        const d = await refresh();
        if (d.role === "admin") show("Inventory");
      } else await account("customer");
    });
  }, []);
  useEffect(() => {
    if (notice) {
      let t = setTimeout(() => toast(""), 3000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  function update(next) {
    storage.setItem("bag", JSON.stringify(next));
    storage.removeItem("attempt");
    change(next);
  }
  function favorite(list) {
    storage.setItem("likes", JSON.stringify(list));
    fav(list);
  }
  if (!data)
    return (
      <div className="loading">
        <h1>forma.</h1>
        {error ? (
          <>
            <p>{error}</p>
            <button className="dark" onClick={() => location.reload()}>
              Reload
            </button>
          </>
        ) : (
          <p>Opening the collection…</p>
        )}
      </div>
    );
  const { products, orders, role } = data,
    admin = role === "admin",
    item = products[sku];
  const lines = products.filter((p) => bag[p.sku] > 0),
    count = lines.reduce((s, p) => s + bag[p.sku], 0);
  const total = lines.reduce((s, p) => s + bag[p.sku] * p.price, 0);
  const fee = delivery === "Pickup" ? 0 : 500;
  const visible = products.filter(
    (p) =>
      (view !== "Saved" || likes.includes(p.sku)) &&
      (cat === "All" || p.category === cat) &&
      [p.name, p.material, p.category]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  if (sort !== "Featured")
    visible.sort((a, b) => (a.price - b.price) * (sort === "Price ↑" ? 1 : -1));
  function heart(p) {
    return (
      <button
        className="heart"
        aria-label={"Save " + p.name}
        aria-pressed={likes.includes(p.sku)}
        onClick={() =>
          favorite(
            likes.includes(p.sku)
              ? likes.filter((x) => x !== p.sku)
              : [...likes, p.sku],
          )
        }
      >
        <Heart fill={likes.includes(p.sku) ? "currentColor" : "none"} />
      </button>
    );
  }
  function detail(p) {
    select(p.sku);
    open("Details");
  }
  function add(p) {
    update({ ...bag, [p.sku]: (bag[p.sku] || 0) + 1 });
    open("Bag");
  }
  const full = (p) => !p.units || bag[p.sku] >= Math.min(20, p.units);
  const invalid = lines.some((p) => bag[p.sku] > p.units);
  async function checkout() {
    const items = lines.map((p) => ({
      sku: p.sku,
      quantity: bag[p.sku],
      price: p.price,
    }));
    const body = { items, delivery, payment },
      sig = JSON.stringify(body);
    let attempt = saved("attempt");
    if (attempt?.sig !== sig) {
      attempt = { sig, id: crypto.randomUUID() };
      storage.setItem("attempt", JSON.stringify(attempt));
    }
    await api("checkout", { ...body, requestId: attempt.id });
    update({});
    pay("Approve");
    navigate("Orders");
    toast("Order confirmed · Simulated payment");
    await refresh();
  }
  const paid = orders.filter((o) => o.state !== "Cancelled");
  const next = {
    Paid: "Packing",
    Packing: "Dispatched",
    Dispatched: "Completed",
  };
  function transition(id, state) {
    run(async () => {
      await api("orders/" + id, { state });
      await refresh();
      toast("Order updated");
    });
  }
  const alert = error && <p role="alert">{error}</p>;
  return (
    <>
      <div className="announcement">
        Demo store　 ·　 Simulated payments only　 ·　 Bangladesh
      </div>
      <header>
        <nav>
          <button
            className="logo"
            onClick={() => navigate(admin ? "Inventory" : "Shop")}
          >
            forma.
          </button>
          <div className="navlinks">
            {(admin
              ? ["Inventory", "Orders"]
              : ["Shop", "Saved", "Orders"]
            ).map((x) => (
              <button
                aria-pressed={view === x}
                key={x}
                onClick={() => navigate(x)}
              >
                {x}
                {x === "Saved" && likes.length ? " (" + likes.length + ")" : ""}
              </button>
            ))}
          </div>
          <div className="tools">
            {!admin && (
              <button
                aria-label="Search"
                onClick={() => {
                  navigate("Shop");
                  setTimeout(() => {
                    document.querySelector("#catalog").scrollIntoView();
                    document.querySelector("#search").focus();
                  }, 1);
                }}
              >
                <Search />
              </button>
            )}
            <button
              className="account"
              aria-label="Demo accounts"
              onClick={() => open("Demo accounts")}
            >
              <UserRound />
              {admin ? "Admin" : "Customer"}
              <ChevronDown />
            </button>
            {!admin && (
              <button aria-label="Shopping bag" onClick={() => open("Bag")}>
                <ShoppingBag />
                <span className="count">{count}</span>
              </button>
            )}
          </div>
        </nav>
      </header>
      <main>
        {!panel && alert}
        {view === "Shop" && (
          <section className="hero">
            <div className="intro">
              <small>THE LIVING COLLECTION</small>
              <h1>
                Room to
                <br />
                <em>breathe.</em>
              </h1>
              <button
                className="dark"
                onClick={() =>
                  document
                    .querySelector("#catalog")
                    .scrollIntoView({ behavior: "smooth" })
                }
              >
                Shop collection <ArrowRight />
              </button>
            </div>
            <button className="heroLink" onClick={() => detail(products[0])}>
              Sora Lounge Chair <ArrowUpRight />
            </button>
          </section>
        )}
        {["Shop", "Saved"].includes(view) && (
          <section id="catalog">
            <div className="between">
              <h2>
                {view === "Shop" ? "The collection" : "Saved pieces"}{" "}
                <sup>{visible.length}</sup>
              </h2>
              <label className="sort">
                <SlidersHorizontal />
                <select
                  aria-label="Sort"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["Featured", "Price ↑", "Price ↓"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="between filters">
              <div className="tabs">
                {["All", "Seating", "Tables", "Lighting", "Objects"].map(
                  (x) => (
                    <button
                      aria-pressed={cat === x}
                      onClick={() => filter(x)}
                      key={x}
                    >
                      {x}
                    </button>
                  ),
                )}
              </div>
              <label className="search">
                <Search />
                <input
                  id="search"
                  type="search"
                  value={q}
                  placeholder="Search pieces"
                  onChange={(e) => query(e.target.value)}
                />
              </label>
            </div>
            <div className="grid">
              {visible.map((p) => (
                <article key={p.sku}>
                  <button
                    className="product"
                    aria-label={p.name}
                    onClick={() => detail(p)}
                  >
                    <Photo p={p} />
                  </button>
                  {heart(p)}
                  <div className="between info">
                    <button onClick={() => detail(p)}>{p.name}</button>
                    <span>{money(p.price)}</span>
                  </div>
                  <div className="between sub">
                    {p.units ? p.material : "Sold out"}
                    <button
                      disabled={full(p)}
                      aria-label={"Add " + p.name}
                      onClick={() => add(p)}
                    >
                      <Plus />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!visible.length && (
              <div className="empty">
                <p>
                  {view === "Saved" && !likes.length
                    ? "Save your favourite pieces with the heart icon."
                    : "No matching pieces."}
                </p>
                <button className="dark" onClick={() => navigate("Shop")}>
                  Browse all pieces
                </button>
              </div>
            )}
          </section>
        )}
        {admin && (
          <section className="metrics">
            <div>
              Sales incl. delivery
              <b>{money(paid.reduce((s, o) => s + o.total, 0))}</b>
            </div>
            <div>
              To pack<b>{orders.filter((o) => o.state === "Paid").length}</b>
            </div>
            <div>
              Stock units<b>{products.reduce((s, p) => s + p.units, 0)}</b>
            </div>
          </section>
        )}
        {["Inventory", "Orders"].includes(view) && (
          <section className="manage">
            <div className="between">
              <h2>{view}</h2>
              <button onClick={() => run(refresh)}>
                <RefreshCw /> Refresh
              </button>
            </div>
            {view === "Inventory" ? (
              products.map((p) => (
                <Edit
                  key={p.sku + "-" + p.version}
                  p={p}
                  busy={busy}
                  save={(p, b) =>
                    run(async () => {
                      await api("admin/stock/" + p.sku, b, "PUT");
                      await refresh();
                      toast("Inventory saved");
                    })
                  }
                />
              ))
            ) : orders.length ? (
              orders.map((o) => (
                <article key={o.id} className="order">
                  <div className="between">
                    <b>#{o.id.slice(0, 8).toUpperCase()}</b>
                    <span className="badge">
                      {o.state === "Cancelled"
                        ? "Cancelled · Refunded"
                        : o.state}
                    </span>
                  </div>
                  <p>
                    {new Date(o.placed).toLocaleString()} ·{" "}
                    {o.delivery === "Pickup"
                      ? "Store pickup"
                      : "Dhaka delivery"}
                  </p>
                  {o.items.map((x) => (
                    <div className="line" key={x.sku}>
                      <Photo p={products[x.sku]} />
                      <span>
                        {products[x.sku].name} × {x.quantity}
                      </span>
                      <b>{money(x.price * x.quantity)}</b>
                    </div>
                  ))}
                  <div className="between">
                    <b>Total {money(o.total)}</b>
                    <div className="actions">
                      {o.state === "Paid" && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                "Cancel this demo order and restore stock?",
                              )
                            )
                              transition(o.id, "Cancelled");
                          }}
                        >
                          Cancel order
                        </button>
                      )}
                      {admin && next[o.state] && (
                        <button
                          disabled={busy}
                          className="dark"
                          onClick={() => transition(o.id, next[o.state])}
                        >
                          Mark {next[o.state]}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty">
                <Package />
                <p>
                  {admin
                    ? "Switch to Customer and place a demo order to manage it here."
                    : "You haven’t placed an order yet."}
                </p>
                <button
                  className="dark"
                  onClick={() =>
                    admin ? open("Demo accounts") : navigate("Shop")
                  }
                >
                  {admin ? "Switch account" : "Shop now"}
                </button>
              </div>
            )}
          </section>
        )}
      </main>
      <footer>
        <span>forma.</span> Furniture & objects　 /　 Demo workspace · 2 hours
      </footer>
      {panel && (
        <Drawer
          key={panel}
          title={panel}
          close={() => {
            if (!busy) {
              open("");
              warn("");
            }
          }}
        >
          {panel === "Demo accounts" && (
            <>
              <p>
                Try both roles in this private demo shop. Switch back to see
                your changes. Data is temporary.
              </p>
              {["customer", "admin"].map((x) => (
                <button
                  disabled={busy}
                  key={x}
                  className="role"
                  onClick={() => run(() => account(x))}
                >
                  {x === "customer" ? <UserRound /> : <Boxes />}
                  <span>
                    {x === "customer" ? "Customer · Nila" : "Admin · Rafi"}
                    <small>
                      {x === "customer"
                        ? "Shop and track orders"
                        : "Manage stock and orders"}
                    </small>
                  </span>
                  {x === role ? <Check /> : <ArrowRight />}
                </button>
              ))}
              <button
                className="text"
                onClick={() => {
                  if (confirm("Leave this shop and start a new demo?")) {
                    storage.removeItem("token");
                    location.reload();
                  }
                }}
              >
                Start a fresh demo
              </button>
            </>
          )}
          {panel === "Details" && (
            <>
              <Photo p={item} />
              <div className="between">
                <h3>{item.name}</h3>
                {heart(item)}
              </div>
              <b>{money(item.price)}</b>
              <p>
                {item.material} · {item.size}
              </p>
              <p>{item.units} in stock</p>
              <button
                className="dark wide"
                disabled={full(item)}
                onClick={() => add(item)}
              >
                Add to bag <Plus />
              </button>
            </>
          )}
          {panel === "Bag" &&
            (!count ? (
              <div className="empty">
                <ShoppingBag />
                <p>Your bag is empty.</p>
                <button
                  className="dark"
                  onClick={() => {
                    navigate("Shop");
                  }}
                >
                  Shop collection
                </button>
              </div>
            ) : (
              <>
                {lines.map((p) => (
                  <div className="line" key={p.sku}>
                    <Photo p={p} />
                    <div>
                      {p.name}
                      <div className="step">
                        <button
                          aria-label="Decrease quantity"
                          onClick={() =>
                            update({ ...bag, [p.sku]: bag[p.sku] - 1 })
                          }
                        >
                          <Minus />
                        </button>
                        {bag[p.sku]}
                        <button
                          aria-label="Increase quantity"
                          disabled={full(p)}
                          onClick={() =>
                            update({ ...bag, [p.sku]: bag[p.sku] + 1 })
                          }
                        >
                          <Plus />
                        </button>
                      </div>
                      {bag[p.sku] > p.units && <p>Only {p.units} left</p>}
                    </div>
                    <b>{money(bag[p.sku] * p.price)}</b>
                  </div>
                ))}
                <div className="between summary">
                  Subtotal <b>{money(total)}</b>
                </div>
                <button
                  className="dark wide"
                  disabled={invalid}
                  onClick={() => open("Checkout")}
                >
                  Checkout <ArrowRight />
                </button>
                <button className="text" onClick={() => open("")}>
                  Continue shopping
                </button>
              </>
            ))}
          {panel === "Checkout" && (
            <>
              <p>
                Demo checkout. No card, personal details or real payment needed.
              </p>
              <h3>Delivery</h3>
              {["Dhaka", "Pickup"].map((x) => (
                <label className="choice" key={x}>
                  <input
                    type="radio"
                    checked={delivery === x}
                    onChange={() => ship(x)}
                  />
                  {x === "Pickup" ? <Store /> : <Truck />}
                  {x === "Pickup"
                    ? "Store pickup · Free"
                    : "Dhaka delivery · ৳500"}
                </label>
              ))}
              <h3>Payment simulation</h3>
              <select
                aria-label="Payment outcome"
                value={payment}
                onChange={(e) => pay(e.target.value)}
              >
                <option value="Approve">Approve payment</option>
                <option value="Decline">Decline payment</option>
              </select>
              <div className="between summary">
                Total · {count} items <b>{money(total + fee)}</b>
              </div>
              <button
                className="dark wide"
                disabled={busy || invalid || !count}
                onClick={() => run(checkout)}
              >
                Place demo order <ArrowRight />
              </button>
              <button
                className="text"
                onClick={() => {
                  warn("");
                  open("Bag");
                }}
              >
                Back to bag
              </button>
            </>
          )}
          {alert}
        </Drawer>
      )}
      {notice && <div role="status">{notice}</div>}
    </>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
