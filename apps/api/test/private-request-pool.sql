-- Isolated fixture only. Roll back so other scenarios remain independent.
begin;
select set_config('test.admin','yes',true),set_config('test.agent','no',true);
create temp table private_input as select to_jsonb(p)||jsonb_build_object('slug','qa-closure-pool','status','draft','contact_person_email','qa@example.test','request_first',true,'formation_closes_at',now()+interval '30 days','payment_cutoff_at',now()+interval '60 days','payment_window_hours',48,'request_terms','QA-only formation terms') as payload from umrah_packages p where id=(select id from test_ids where name='package');
insert into test_ids values('private-request-package',create_public_umrah_package(
 (select payload||jsonb_build_object('slug','qa-private-request','pool_visibility','private') from private_input),current_date+90,20));
insert into test_ids select 'private-request-departure',id from umrah_package_departures where package_id=(select id from test_ids where name='private-request-package');
insert into umrah_package_agencies values((select id from test_ids where name='private-request-package'),'00000000-0000-0000-0000-000000000099');
update umrah_packages set images='["qa.webp"]',status='published' where id=(select id from test_ids where name='private-request-package');
select set_config('test.admin','no',true),set_config('test.uid','00000000-0000-0000-0000-000000000002',true);
select test_fails(format('select submit_umrah_pool_requests(%L,gen_random_uuid(),''[{"pilgrims":[{"full_name":"Unauthorized","gender":"male"}]}]'',true)',(select id from test_ids where name='private-request-departure')),'reserved for its assigned agency');
select set_config('test.agent','yes',true),set_config('test.uid','00000000-0000-0000-0000-000000000004',true);
delete from umrah_package_agencies where package_id=(select id from test_ids where name='private-request-package');
select test_fails(format('select submit_umrah_pool_requests(%L,gen_random_uuid(),''[{"agencyCustomerId":"00000000-0000-0000-0000-000000000088","pilgrims":[{"full_name":"Unassigned agent","gender":"male"}]}]'',true)',(select id from test_ids where name='private-request-departure')),'reserved for its assigned agency');
insert into umrah_package_agencies values((select id from test_ids where name='private-request-package'),'00000000-0000-0000-0000-000000000099');
select submit_umrah_pool_requests((select id from test_ids where name='private-request-departure'),gen_random_uuid(),'[{"agencyCustomerId":"00000000-0000-0000-0000-000000000088","pilgrims":[{"full_name":"Assigned agency pilgrim","gender":"male"}]}]',true);
select test_assert((select booked_seats=1 from umrah_package_departures where id=(select id from test_ids where name='private-request-departure')),'private request did not reserve exactly one place');
select test_assert((select agency_id='00000000-0000-0000-0000-000000000099' and order_id is null from umrah_pool_requests where departure_id=(select id from test_ids where name='private-request-departure')),'private request lost agency or created premature payment');
rollback;
