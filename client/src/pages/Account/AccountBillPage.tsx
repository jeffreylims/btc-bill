import { useParams } from 'react-router-dom';

import ChainBillPage from '@client/src/pages/ChainBill/ChainBillPage';

const AccountBillPage = () => {
  const { chain = 'tron', address = '' } = useParams();
  return <ChainBillPage chain={chain} address={address} />;
};

export default AccountBillPage;
