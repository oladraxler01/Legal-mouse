-- Cases sorted into the 27 courses (approved list). The course is stored in authorities.sub_type.
-- Also removes 12 repeat copies of the same case and adds the missing year to one title.
begin;

delete from public.authorities where type = 'Case' and id in (
  '07f86fa9-0b74-4d86-98e8-b026ffdc6956',
  '08437ebd-cdde-4797-b698-3bb551c70aa4',
  '0d17820c-ee03-4bb8-b421-b2671c71921f',
  '1ed95683-4d6b-4322-9203-cde2c6f2feb7',
  '25c2e78d-ccb6-454d-8cda-5e7a61a51b2a',
  '34d3004f-fa1f-4d84-b149-bc8235276d96',
  '4bfd9a67-6774-4153-85f0-2bb91ce73d5e',
  '6dd90f43-4b10-4086-96c6-58e7a036d7f6',
  '8d34b202-9d91-407f-9225-97ee95747b90',
  'b2500263-202b-481d-86c4-2fe8ae03e178',
  'bc381998-4449-4acb-ace0-68ef52a2595a',
  'e844f057-3071-4a54-9e61-2349518db5c8'
);

update public.authorities set sub_type = 'Alternative Dispute Resolution' where type = 'Case' and id in (
  'd1cb9d28-0f44-44ba-b298-33ffb20b575f',
  '8b1b1aed-6d15-4a2b-8502-f1bb83d437c3',
  '8cc03009-a3a4-45a1-a51c-b009df343832',
  '7bb85281-9c17-4621-9769-55e56a979e4f',
  'af1096c6-e0bc-4a96-b870-921f399b72df',
  '979c7e57-fb24-42d1-81f5-4c791a22d482'
);

update public.authorities set sub_type = 'Constitutional Law' where type = 'Case' and id in (
  '57e45a90-4f25-4eb2-9d21-0300fead0558',
  '083c4cf6-addd-4dd7-8290-069addc83026',
  '5e2129fc-9398-4789-8dd3-a17cc09ef173',
  '169b5d62-79a0-4f55-b312-45f05e4d5d04',
  '0ecf20a7-9d07-4fc1-9cfc-38caf6cf14d9',
  '6d24f49e-c0de-4537-bd2a-41f21fac3d07',
  '6125ba53-ccca-4729-9a6f-f48a9af58bf1',
  '81bd9db4-0477-4164-93de-74ccf010efd5',
  '468ae1d0-ae56-47d0-9102-e0db1a50cfbd',
  '6765c048-3f73-413a-8af4-924e0bfeae58',
  '8f9e4d94-84f9-4355-9176-818a4c764fd2',
  'c378836c-d4d2-4a84-88ab-32f1d99d83fb',
  'd36d3d50-2e64-4b59-9c76-9c923e749a72',
  '5b5ae2b3-6a61-4012-a167-aac901e9c0ff',
  '21cc75d6-965b-413a-aaae-b475e0f8a584',
  'd638032c-2a22-40ec-a46a-da4ffff38cdb',
  '118ae86a-69d3-40d3-bf5d-45829da0ea6c',
  '5e5f8e9a-ce5d-4f5d-8072-2fd2e6945777',
  '05176052-088a-471a-a107-8feb9fce24b4',
  '5ee17fde-dcfa-4644-bd7e-df72bfa47fab',
  'b5a3922e-ebc1-4389-8425-1f9057385d1f',
  '5cc1112e-7495-4209-9d36-96f93f941d5e',
  'e1c898ea-602e-4257-996e-4847f5db3d41',
  '9146d665-e7de-41ce-931d-8cf320b04b23',
  'fedc4d3e-9aaa-4a62-be21-36c82529fe5b',
  'd6d19558-3644-4440-8a71-b81b2bffdb9a',
  'df75758a-987a-489f-a461-e84be49c6cc6',
  'cfadcafa-3e75-4b9f-b510-e9e27dbe8be8',
  '7b63c05e-30de-43e2-a27f-780a1850bf63',
  '723ccfd3-3eb6-4eb7-ae1d-124edc5ff0cc',
  'abf53082-a288-473a-b36b-bf78514318c0',
  'a763f8b8-dfdc-408c-a381-13a87d27ffa2',
  '1cc4ee34-e049-4186-afc6-9c0f80d2120d',
  'aa22fbde-8de3-4df7-8d8e-88e3e5017f9a',
  '828f81ab-791a-4750-b269-a86aba9e35fd',
  '1c449212-c137-49e5-8db9-f92c9f174f56',
  'facc0b3e-0ccc-4fd0-b37a-0dba00ee11cb',
  'f0e707bc-e7fb-43ee-89db-c9720e58fe65',
  'd8f5c430-bf77-4cb9-8484-9d2be27f619c',
  'eb955eaf-3d9d-4f80-805b-2375a5c82912',
  'fdb56974-1eb1-44b9-b225-0ac3ef46c314',
  'b574f499-fa43-4e80-aebd-a19291032a4d'
);

update public.authorities set sub_type = 'Criminal Law' where type = 'Case' and id in (
  'a0c7c34b-25d4-4257-8b3e-23a6bb02283d',
  '94af5c0b-829c-49ba-a5b5-5b039ec5b6ed',
  'c314f79d-5d62-4798-abbf-e1bc789cba04',
  'bbf2000e-ebf8-40dc-8fff-2717248f52ff',
  'b87e330e-b69f-45e0-b3bd-4e49a563ce72',
  '3fd73166-1b91-48e2-917a-9f06560b2674',
  'dee1d098-6490-46cd-92aa-d50f21592749',
  '03ecbf1f-3578-4a81-a2df-df31e941cf56',
  '262f3455-08ff-4e84-9021-637f3b2d58b4',
  '7ac4b1e0-2e8e-4d1a-8b6c-b10937d7f673',
  '35b4ae85-8066-4327-943c-471963a8ba25',
  '378aa0ab-44bf-43a1-a5c6-6aa618518baa',
  'a2905404-3ea6-44a7-aab4-0489b872f511'
);

update public.authorities set sub_type = 'Employment Law' where type = 'Case' and id in (
  '5e55ca6c-1e43-4724-8dc5-7d8127814a3b',
  'cb0631f1-b68b-4259-a4ef-0c43cca951ea',
  'e1bb48a8-6d4b-4dcf-a708-bfde7f2537d9',
  '44dd7adb-4591-4246-b41d-b2286fae36fd',
  'a9b8a63e-85b0-47f9-ab43-4adc73291de8',
  'e694420d-bea3-4e0e-b9ac-611a379ba8e0',
  '26362153-d225-45de-ada1-f8021b8b7531',
  '88f86a07-52d7-4714-8bc2-566b78869613',
  '4649edde-a38a-428c-a0a4-81fc33cd364d',
  'fdaddd04-b3ff-4891-b5ab-c210a63b734a',
  '85142d8f-a24a-46a5-956a-3cbc1a6e3f5a',
  '3d964748-2ff0-4755-9831-5afa41ea82df',
  '7169b7cb-ed7b-417c-81d9-6394e71ce87b',
  '1bd962f4-2a63-4943-8738-e8bdf6a5805f',
  '4fa46d3e-c46e-44de-9da3-eda736f31e53',
  '7203d04d-99b6-4228-abb5-c9d0e30ff8c3',
  '15a8a2b7-89cd-4d3f-8c8e-403784e31b5a',
  'abb0e409-9727-49b7-b82c-14124dcc2a8d',
  'de27034b-7af6-4224-85e2-c8e5d75c3b5e',
  '6f6b0e91-d16a-4ca6-8086-676d4c5c7f61',
  'b8dd465f-3621-476c-ab88-8eb423e40a3c'
);

update public.authorities set sub_type = 'Family Law' where type = 'Case' and id in (
  '5c096b7f-8ea6-41c8-833b-bd4f61434b1d',
  'd2588d48-717f-48d7-a3de-a6aafacee15e',
  '548ebb76-d3e1-415e-87e2-32c9409af220',
  '86d284f2-e4ab-4b39-9342-d8ccf6687084',
  '66e6ce2e-64f8-49a4-9e9b-78a4303b1a19'
);

update public.authorities set sub_type = 'Jurisprudence' where type = 'Case' and id in (
  'ee437f3a-b2dd-44c0-8e82-5e899730d263'
);

update public.authorities set sub_type = 'Law of Contract' where type = 'Case' and id in (
  '5b549510-4cc5-4511-b83f-df906b9aafe9',
  '626853c8-244f-4c99-8f30-f6f8f94ddc95',
  'cd1cedd7-b09d-41c0-a7f2-9659f8110ca6',
  '827af9d8-f2b5-4cc2-9eb5-261d141b60da',
  'e916e103-7600-4ada-adba-89e39862441b',
  'c81948ba-f2a9-410d-bfda-c59adb7a30e4',
  '67836ae1-b99a-4fae-871b-98edc4924abc',
  '3774fed6-7d2a-4930-aafa-401a1ba5c2a5',
  '3697a719-d860-4f14-8627-80fab56a8deb',
  'd7fd5561-d0e2-407b-af48-c8030288d97c',
  '3ac44982-c0f8-4e2e-8edd-c7027ddc44ad',
  '3b59bc6e-1558-4bcb-96fe-1967c5fa61d7',
  'fbbb747e-413d-4a90-9fb7-d1b7e1bea547',
  '9b222bd6-272e-4fde-b3b8-38aeefa4af7c',
  '71bd9696-eca7-4d05-b9dc-701e2f0b0210',
  '6f991e9b-7fd3-4a88-8550-5b3316e99dbd'
);

update public.authorities set sub_type = 'Law of Evidence and Procedures' where type = 'Case' and id in (
  '0e55a6f0-1ee4-4303-93b4-6f69366df935',
  '652141fd-f0bc-48d9-9f46-2144243de126',
  'ad8b7028-2ccb-4a38-b0ba-f07d5fe225b3',
  '0c0c5244-8576-4691-bff9-8a4140ab3c7b',
  'd45f97d3-008c-44f7-9081-aedb9a5bd22e',
  '256e20d1-d2dd-4c27-9ffd-72f3a5d1c18b',
  '17e531aa-60d4-4eda-a098-964e5c63ef04',
  'ecc523e6-9872-4c2c-9e09-90053b112f28',
  '5ae08e74-f9d1-46bd-87c5-59f17f90801c',
  'fbb8eda3-56d9-4d32-adfa-81ff1490132a',
  '8ae9b1ba-472f-4da8-be3f-5a3af055654b',
  '19cf3260-e9e2-4f61-99f6-a8f03cffe445',
  'ea592f5f-89a2-4920-957d-200f6e19005f'
);

update public.authorities set sub_type = 'Law of Taxation' where type = 'Case' and id in (
  '9f4d0bb4-1f2d-415e-a5b6-3808d38ac491',
  'ca9c4619-38f0-4534-9274-feb05d89cf1e',
  '86def860-3380-4834-a027-f578c851435e'
);

update public.authorities set sub_type = 'Law of Torts' where type = 'Case' and id in (
  '6c991abc-21b7-4c7f-a666-224df1a0a3c3',
  'eee6a63c-b0c3-4779-bd4d-8f8274782339',
  '3092a16c-edd7-426b-a204-511311c1eb52',
  'd0b9e7e6-892e-4c13-854a-a44a152cd9b6',
  '23266a55-2ccf-4d3b-9e29-87bef3d03b9b',
  '8299046d-3b41-487e-a40d-066f542b26e1',
  '59f51ff9-6f7b-495d-a00e-efb40b659319',
  'a8efddb8-0d9f-4830-b476-82a8f37e51f2',
  '7f07a4f9-8ee7-4a0f-8517-56780b5725ce',
  '38599811-711f-4eef-a511-87b0d79a5dba',
  '553269f7-0f58-464d-8e15-a6a863e1babe',
  'de5026d9-ed39-4652-884e-850ce4b851e7',
  '2848db97-c0d4-4d51-b6de-e74ef63de5b1',
  'b7905cd9-989f-4359-92b0-9757bec8dc6c'
);

update public.authorities set sub_type = 'Nigerian Legal Method' where type = 'Case' and id in (
  'dde9160f-c307-40e1-829e-3f0f2a7cb212'
);

update public.authorities set sub_type = 'Nigerian Legal System' where type = 'Case' and id in (
  'e2e94757-0a03-4403-843e-5270216a318a',
  '0c7ce228-0b3b-4481-9078-5a4de1601aed'
);

update public.authorities set sub_type = 'Oil and Gas Law' where type = 'Case' and id in (
  '1b3bd29d-ae58-4be6-8757-b2d163cc73bd',
  'de964ecc-af26-416a-b8d6-15273457a241',
  '47a425a7-6255-46db-bc64-6341ba620fe4'
);

update public.authorities set sub_type = 'Property Law' where type = 'Case' and id in (
  '408de731-70f9-4c70-beca-24c39cb3e53f',
  'd5f5d24a-f0c9-4d12-a1c7-dc5134f0e11a',
  '6f33df73-3418-4649-a48c-ca1ca142a384',
  '39a36f04-d657-406e-b66d-835eda16d549',
  '17352af7-6e6a-42a3-9a61-944d89be6099',
  'e07f3dbf-a6c9-4eff-b1e1-c3e8aa96ad7a',
  'b08a3cbe-c0ea-4774-b915-35c2935ed901'
);

update public.authorities set sub_type = 'Public and International Law' where type = 'Case' and id in (
  '6ee71dbe-9f50-469f-9d85-52419c565179',
  '40eaba89-137a-4edd-9d88-530c8f0dac9f',
  '807f2c4e-1037-42b9-9b69-43050dea33a5',
  'ebf975b2-64bf-4652-ab52-15af06164f59',
  'd4cb826c-1b70-4563-a342-20c2b6e5aac0',
  'f8d53f1e-c34c-4545-80e8-daca70163548',
  '8d394ba1-4e4b-4693-bd66-11444366b509',
  'dc99364c-5245-40ce-86fe-978631dcef58',
  '66e86365-4ad9-4a5d-8515-1927560dba17',
  '7392ac6f-fdab-4aab-91f2-00608186a268',
  'a87f2414-e213-4df2-b809-b91d55ef3582',
  'd0b6e382-e6a2-4216-a3ea-407017429cf0',
  'fd854601-577a-4251-b810-429d00645d04',
  '7b471f31-4e08-4bac-91c6-3d1ac3531213',
  'e17f7d7b-e787-40fa-ae17-73a4136c5143',
  '5e035650-c20b-418e-be58-7fee08b12d5d',
  'b0a4bef4-93ec-442e-9d55-85e98cb41bf7',
  'be984045-4ff5-4e57-88ba-8fd171243e6d',
  '78b1f04c-b5b7-49a6-92b9-9b0f3825d926',
  '684daca8-fbe8-4d6e-a7f3-8bae53434978',
  'bc9a29a3-bcc2-469d-9b12-fea4e51f726d',
  '866726bc-39d4-4f23-93c5-2a68402d2363',
  '1d1c0d77-31fd-4f14-87a8-63675a32da0a',
  '7c6f6b3f-623c-4a04-a693-eb0716bb172e',
  'c1dd3b30-5f77-40f4-9a23-6ca4258c2e13',
  '8707526f-39e8-4300-80c7-5b3f7fc90b74',
  '42820a2e-1174-4b2c-a964-6c283a478739',
  'f0cf1107-5853-4161-8690-94f5c0510ff1',
  'a3f0f844-c394-44c1-bbcd-0bbd3b3e30dc',
  'bacb947a-fcf3-42cc-be79-72a1565e01bc',
  'ce4bd59d-6c83-4c55-8724-891b52f157d8',
  'e7b0edcb-1497-4473-8a34-9a0f64983a6c'
);

update public.authorities set title = 'A.G. Anambra State v. A.G. Federation (2007)' where id = '5e2129fc-9398-4789-8dd3-a17cc09ef173';

commit;

select sub_type as course, count(*) as cases from public.authorities where type = 'Case' group by 1 order by 2 desc;
