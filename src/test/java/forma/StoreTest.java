package forma;

import static org.junit.jupiter.api.Assertions.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
class StoreTest {
    @Autowired Store store;
    @Autowired JwtDecoder decoder;
    Jwt customer,admin;

    @BeforeEach void setup(){
        customer = decoder.decode(store.demo(null,"customer").get("token"));
        admin = decoder.decode(store.demo(customer,"admin").get("token"));
    }
    Store.Checkout order(String payment, Store.Line...lines) {
        return new Store.Checkout(UUID.randomUUID(), List.of(lines),"Pickup",payment);
    }
    int stock(){
        return ((Store.Product)((List<?>)store.store(customer).get("products")).getFirst()).units();
    }
    @Test void rollbackAndDecline(){
        var first = new Store.Line(0,1,28500);
        var wrong = new Store.Line(1,1,10);
        assertThrows(ResponseStatusException.class,()->store.checkout(customer, order("Approve",first,wrong)));
        assertEquals(8,stock());
        assertThrows(ResponseStatusException.class,()->store.checkout(customer, order("Decline",first)));
        assertEquals(8,stock());
    }
    @Test void duplicateRequestAndCancellation(){
        var cart=order("Approve",new Store.Line(0,2,28500));
        var result=store.checkout(customer,cart);
        assertEquals(result,store.checkout(customer,cart));
        assertEquals(6,stock());
        var id=UUID.fromString(result.get("id"));
        var cancel=new Store.Change("Cancelled");
        store.transition(customer,id,cancel);
        assertThrows(ResponseStatusException.class,()->store.transition(customer,id,cancel));
        assertEquals(8,stock());
    }
    @Test void lastUnitHasOneBuyer() throws Exception {
        store.adjust(admin,0,new Store.Adjustment(1,28500,0));
        try(var pool=Executors.newVirtualThreadPerTaskExecutor()){
            List<Future<Integer>> results=new ArrayList<>();
            for(int n=0;n<12;n++) results.add(pool.submit(()->{
                try{
                    store.checkout(customer,order("Approve",new Store.Line(0,1,28500)));
                    return 1;
                }catch(ResponseStatusException e){
                    assertEquals(409,e.getStatusCode().value());
                    return 0;
                }
            }));
            int winners=0;
            for(var f:results) winners+=f.get();
            assertEquals(1,winners);
            assertEquals(0,stock());
        }
    }
}
