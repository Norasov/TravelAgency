using AutoMapper;
using TravelAgency.Application.Features.RoomTypes;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class RoomTypeProfile : Profile
{
    public RoomTypeProfile()
    {
        CreateMap<CreateRoomTypeDto, RoomType>(MemberList.Source);
        CreateMap<UpdateRoomTypeDto, RoomType>(MemberList.Source);
        CreateMap<RoomType, RoomTypeDto>();
        CreateMap<RoomType, RoomTypeListItemDto>();
    }
}
