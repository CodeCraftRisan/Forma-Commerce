create table if not exists shop (
  id varchar(36) primary key, expires bigint not null
);
create table if not exists stock (
  shop_id varchar(36) references shop(id) on delete cascade,
  sku int not null, price int not null check(price>0),
  units int not null check(units>=0), version int not null default 0,
  primary key(shop_id, sku)
);
create table if not exists purchases (
  id varchar(36) primary key,
  shop_id varchar(36) not null references shop(id) on delete cascade,
  placed bigint not null, state varchar(20) not null,
  delivery varchar(30) not null, total int not null,
  request_id varchar(36) not null, signature varchar(1024) not null,
  unique(shop_id, request_id)
);
create table if not exists items (
  purchase_id varchar(36) references purchases(id) on delete cascade,
  sku int not null, quantity int not null check(quantity>0),
  price int not null, primary key (purchase_id,sku)
);
