package forma;

import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class Store {
    private final JdbcTemplate db;
    private final JwtEncoder encoder;

    public Store(JdbcTemplate db, JwtEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }
    record Product(int sku, String name, String category, String material, String size,
                   int price, int units, int version) {}
    record Line(int sku, int quantity, int price) {}
    record Purchase(String id, long placed, String state, String delivery, int total, List<Line> items) {}
    record Checkout(UUID requestId, List<Line> items, String delivery, String payment) {}
    record Adjustment(int units, int price, int version) {}
    record Change(String state) {}

    @GetMapping("/health")
    public Map<String, Integer> health() {
        return Map.of("ready", db.queryForObject("select 1", Integer.class));
    }

    @Scheduled(fixedDelay = 600000)
    public void expire() {
        db.update("delete from shop where expires < ?", System.currentTimeMillis());
    }

    private static void require(boolean valid, int code, String reason) {
        if (!valid) throw new ResponseStatusException(HttpStatus.valueOf(code), reason);
    }
    @ExceptionHandler(ResponseStatusException.class)
    public org.springframework.http.ResponseEntity<?> reject(ResponseStatusException e) {
        return org.springframework.http.ResponseEntity.status(e.getStatusCode())
            .body(Map.of("message", e.getReason()));
    }

    private String space(Jwt token, boolean lock) {
        String id = token.getSubject();
        var ids = db.queryForList("select id from shop where id=? and expires>?" +
                (lock ? " for update" : ""), String.class, id, System.currentTimeMillis());
        require(!ids.isEmpty(), 401, "Demo expired");
        return id;
    }

    // The visitor can switch between two fictional accounts inside their own shop.
    @PostMapping("/api/demo")
    @Transactional
    public Map<String,String> demo(@AuthenticationPrincipal Jwt current, @RequestParam String role) {
        require("customer".equals(role) || "admin".equals(role), 400, "Unknown account");
        String id;
        if (current == null) {
            require(db.queryForObject("select count(*) from shop", Integer.class)<1500,429,"Demo capacity reached");
            id = UUID.randomUUID().toString();
            db.update("insert into shop values (?,?)", id, System.currentTimeMillis()+7200000L);
            int sku = 0;
            for (var p : Catalog.products)
                db.update("insert into stock(shop_id,sku,price,units) values (?,?,?,?)",
                          id,sku++,p.price(),p.units());
        } else {
            id = space(current,false);
        }
        var now = Instant.now();
        var claims = JwtClaimsSet.builder().subject(id).issuedAt(now).expiresAt(now.plusSeconds(7200))
                .claim("scope",role).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return Map.of("token",encoder.encode(JwtEncoderParameters.from(header,claims)).getTokenValue());
    }

    private List<Line> lines(String id) {
        return db.query("select sku,quantity,price from items where purchase_id=? order by sku",
                (rs,n)->new Line(rs.getInt(1),rs.getInt(2),rs.getInt(3)),id);
    }

    @GetMapping("/api/store")
    @Transactional
    public Map<String,Object> store(@AuthenticationPrincipal Jwt token) {
        String id = space(token,true);
        var products = db.query("select sku,price,units,version from stock where shop_id=? order by sku",
                (rs,n)->{
                    int sku = rs.getInt(1);
                    var p = Catalog.products.get(sku);
                    return new Product(sku,p.name(),p.category(),p.material(),p.size(),
                            rs.getInt(2),rs.getInt(3),rs.getInt(4));
                },id);
        var orders = db.query("select id,placed,state,delivery,total from purchases where shop_id=? order by placed desc",
                (rs,n)->new Purchase(rs.getString(1),rs.getLong(2),rs.getString(3),
                        rs.getString(4),rs.getInt(5),lines(rs.getString(1))),id);
        return Map.of("products",products,"orders",orders,"role",token.getClaimAsString("scope"),"shop",id);
    }

    @PostMapping("/api/checkout")
    @Transactional
    public Map<String,String> checkout(@AuthenticationPrincipal Jwt token, @RequestBody Checkout input) {
        String shop = space(token,true);
        require(input.requestId()!=null && input.items()!=null && !input.items().isEmpty()
            && input.items().size()<=9 && ("Dhaka".equals(input.delivery()) || "Pickup".equals(input.delivery())),
            400,"Choose items and a delivery option");
        String key = input.requestId().toString();
        var items = new TreeMap<Integer,Line>();
        for (var line : input.items()) {
            require(line!=null && line.quantity()>0 && line.quantity()<=20 && line.sku()>=0
                    && line.sku()<9 && items.put(line.sku(),line)==null,400,"Invalid cart");
        }
        String sig = input.delivery()+"/"+input.payment()+items.values();
        var existing = db.queryForList("select id,signature from purchases where shop_id=? and request_id=?",shop,key);
        if (!existing.isEmpty()) {
            require(sig.equals(existing.getFirst().get("signature")),409,"Checkout already used");
            return Map.of("id",existing.getFirst().get("id").toString());
        }
        require("Approve".equals(input.payment()),402,"Demo payment declined. Your bag is unchanged.");
        require(db.queryForObject("select count(*) from purchases where shop_id=?",Integer.class,shop)<50,
                409,"Demo order limit reached");
        int total = input.delivery().equals("Pickup") ? 0 : 500;
        for (var line : items.values()) {
            int updated = db.update("update stock set units=units-?,version=version+1 where shop_id=? and sku=? and price=? and units>=?",
                line.quantity(),shop,line.sku(),line.price(),line.quantity());
            require(updated==1,409,"Stock or price changed. Review your bag.");
            total += line.price()*line.quantity();
        }
        String id = UUID.randomUUID().toString();
        db.update("insert into purchases values (?,?,?,?,?,?,?,?)",id,shop,System.currentTimeMillis(),
                  "Paid",input.delivery(),total,key,sig);
        for (var line : items.values())
            db.update("insert into items values (?,?,?,?)",id,line.sku(),line.quantity(),line.price());
        return Map.of("id",id);
    }

    @PutMapping("/api/admin/stock/{sku}")
    @Transactional
    public void adjust(@AuthenticationPrincipal Jwt token,@PathVariable int sku,@RequestBody Adjustment edit) {
        String shop = space(token,true);
        require(edit.price()>0 && edit.price()<=1000000 && edit.units()>=0 && edit.units()<=999,
                400,"Check price and stock limits");
        require(db.update("update stock set price=?,units=?,version=version+1 where shop_id=? and sku=? and version=?",
                edit.price(),edit.units(),shop,sku,edit.version())==1,409,"Inventory changed. Please refresh.");
    }

    @PostMapping("/api/orders/{id}")
    @Transactional
    public void transition(@AuthenticationPrincipal Jwt token,@PathVariable UUID id,@RequestBody Change change) {
        String shop = space(token,true);
        String key = id.toString();
        var states = db.queryForList("select state from purchases where shop_id=? and id=?",String.class,shop,key);
        require(!states.isEmpty(),404,"Unknown order");
        String from = states.getFirst(), to = change.state();
        boolean cancel = "Cancelled".equals(to);
        require(cancel || "admin".equals(token.getClaimAsString("scope")),403,"Admin only");
        require(switch (from) {
            case "Paid" -> cancel || "Packing".equals(to);
            case "Packing" -> "Dispatched".equals(to);
            case "Dispatched" -> "Completed".equals(to);
            default -> false;
        },409,"This order can no longer be changed that way.");
        if(cancel) for(var line:lines(key))
            db.update("update stock set units=units+?,version=version+1 where shop_id=? and sku=?",
                    line.quantity(),shop,line.sku());
        db.update("update purchases set state=? where id=?",to,key);
    }
}
