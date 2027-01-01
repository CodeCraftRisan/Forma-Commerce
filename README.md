# Forma Commerce

**[Shop the live demo →](https://forma-commerce-risan.onrender.com/)**　·　[Verified test run](https://github.com/CodeCraftRisan/Forma-Commerce/actions/runs/53153508237)　·　No password needed

[![Forma checks](https://github.com/CodeCraftRisan/Forma-Commerce/actions/workflows/verify.yml/badge.svg)](https://github.com/CodeCraftRisan/Forma-Commerce/actions/workflows/verify.yml)

A furniture store for a fictional Bangladesh design studio. Shop nine pieces, simulate a payment and follow the same order through fulfilment in the admin view. Built with Java 21, Spring Boot, Spring Security, JDBC, React and Docker.

![Forma storefront layout](docs/desktop.webp)

## Try both demo accounts

The store starts as **Customer · Nila**. Use the account menu beside the bag to switch roles in the same tab. No password, real address or card number is required.

1. Open the Sora Lounge Chair and add two to your bag. Choose Dhaka delivery for a total of ৳57,500 including delivery.
2. Choose **Decline payment** and place the order. The bag stays intact. Switch to **Approve payment** and try again.
3. Switch to **Admin · Rafi**. Compare the chair's remaining units with the starting stock of eight. Edit a price or quantity, then open Orders and move the purchase through Packing, Dispatched and Completed.
4. Return to Customer and check the order history. On a separate paid order, try cancellation before packing to restore the items to stock.

[Mobile storefront preview](docs/mobile.webp)

## How the store works

- React handles category filters, material and product search, sorting, saved pieces, quantity controls and a responsive checkout. The bag, saved pieces and demo token use tab session storage.
- Spring Security verifies signed JWTs. Each new demo gets its own shop. A visitor can intentionally request either account in their shop. These are public portfolio roles, not private staff identities.
- A database row lock serializes changes within a shop. Conditional stock updates check price and quantity. The transaction rolls back the entire cart if one line is unavailable. Order items retain the checkout price.
- Checkout accepts a request UUID. Retrying an identical purchase returns its original ID. Reusing the key with different contents returns a conflict. Versioned admin edits reject stale stock changes.
- Prices are whole BDT. Dhaka delivery costs ৳500 and store pickup is free. Payments, refunds and shipping are simulated. The catalog and generated product illustrations are fictional.

## Run locally

With Docker from the repository root

```sh
docker build -t forma .
docker run --rm -p 127.0.0.1:8080:8080 forma
```

Or use Node 24, Maven 3.9 and JDK 21

```sh
(cd web && npm ci && npm run build)
mvn -s settings.xml -B package
java -jar target/forma-1.0.jar
```

Open [localhost](http://127.0.0.1:8080). The application serves the compiled frontend and JSON API on one port. For PostgreSQL, supply `DB_URL` (a JDBC URL), `DB_USER` and `DB_PASSWORD` for a dedicated empty database. Keep credentials out of source control.

## Verification

[Transaction tests](src/test/java/forma/StoreTest.java) cover rollback, payment decline, duplicate checkout, cancellation and twelve concurrent attempts to buy the final unit. GitHub Actions runs these against PostgreSQL 16 and H2. [Browser tests](tests/shop.py) exercise customer and admin actions on a disposable packaged server at 375 and 1366 pixels and check HTTP permissions.

With Chrome and Python available and the local application running

```sh
python -m pip install playwright==1.55.0
python tests/shop.py
```

## Demo constraints

The public instance uses in-memory H2. Shops last up to two hours or until a service restart. Signing keys are ephemeral. A shop is limited to 50 orders. The free instance may take time to wake up. A real retail deployment would require private identities, durable keys and data, inventory shared across buyers, migrations and a verified payment provider.
