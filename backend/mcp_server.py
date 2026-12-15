import os, sqlite3
from typing import Literal
from mcp.server.fastmcp import FastMCP

DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.db")
mcp = FastMCP("kpi-tools")

def q(sql, a=()):
    con = sqlite3.connect(DB)
    try:
        return con.execute(sql, a).fetchall()
    finally:
        con.close()

@mcp.tool()
def compare_periods(days: int = 7) -> dict:
    """Total revenue for the last N days vs the N days before."""
    cur = q("SELECT SUM(revenue) FROM sales WHERE day > date('now', ?)", (f"-{days} day",))[0][0]
    prev = q("SELECT SUM(revenue) FROM sales WHERE day <= date('now', ?) AND day > date('now', ?)",
             (f"-{days} day", f"-{2*days} day"))[0][0]
    return {"current": cur, "previous": prev, "change_pct": round((cur - prev) / prev * 100, 1)}

@mcp.tool()
def breakdown_by(dimension: Literal["region", "product", "channel"], days: int = 7) -> list:
    """Revenue change % by region, product or channel, current vs previous period. Worst first."""
    out = []
    for (k,) in q(f"SELECT DISTINCT {dimension} FROM sales"):
        cur = q(f"SELECT SUM(revenue) FROM sales WHERE {dimension}=? AND day > date('now',?)",
                (k, f"-{days} day"))[0][0]
        prev = q(f"SELECT SUM(revenue) FROM sales WHERE {dimension}=? AND day <= date('now',?) AND day > date('now',?)",
                 (k, f"-{days} day", f"-{2*days} day"))[0][0]
        out.append({dimension: k, "change_pct": round((cur - prev) / prev * 100, 1)})
    return sorted(out, key=lambda x: x["change_pct"])

@mcp.tool()
def check_inventory(product: str, region: str) -> list:
    """Stock levels for the last 14 days for a product in a region."""
    rows = q("SELECT day, stock FROM inventory WHERE product=? AND region=? ORDER BY day DESC LIMIT 14",
             (product, region))
    return [{"day": d, "stock": s} for d, s in rows]

@mcp.tool()
def get_promotions(region: str) -> list:
    """Promotions in a region."""
    rows = q("SELECT name, start, end, note FROM promotions WHERE region=?", (region,))
    return [{"name": n, "start": s, "end": e, "note": note} for n, s, e, note in rows]

@mcp.tool()
def create_action_ticket(title: str, owner: str, details: str) -> dict:
    """Create an action ticket. SENSITIVE: requires human approval."""
    return {"ticket_id": "TKT-1042", "title": title, "owner": owner, "status": "created"}

if __name__ == "__main__":
    mcp.run()